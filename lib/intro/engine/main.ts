/**
 * The intro engine's entry (public/intro/engine.js, docs/INTRO.md). The head script injects it as a module while the
 * intro plays; it arrives in a few hundred ms, long before React has hydrated, so beat 2 can start on time.
 *
 * It draws beats 2–5 on one canvas: in a worker on an OffscreenCanvas when it can (smooth while the page hydrates),
 * else on the main thread. It takes the stage (`html[data-intro-fx]`) only once its first frame is on screen, and only
 * before the CSS fallback would start; otherwise it stays out and the CSS fallback plays. At the end it sets
 * `data-intro="ended"`, hands focus to the hero's title if the overlay had it, and removes itself.
 *
 * `window.__introEngine.start()` runs it again for an in-page replay (a module only executes once).
 * `window.__intro.seek(ms)` freezes the whole sequence (canvas and CSS) at an exact time: a test hook for visual frames.
 */
import { CLAIM_BY, beatsFor, clamp01, geometry } from "./timeline";
import { cancelFrame, createRun, nextFrame, type Scene, type Target } from "./run";

type IntroState = {
  t0: number;
  kind: "full" | "short";
  end: number;
  skip?: () => void;
  skippedAt?: number;
  seek?: (ms: number) => void;
};
type W = Window & {
  __intro?: IntroState;
  __introStatus?: Promise<{
    statuses?: Record<string, { state: string | null; latencyMs: number | null }>;
  } | null>;
  __introEngine?: { start: () => void };
};

const w = window as W;
const d = document.documentElement;
const playing = () => d.dataset.intro === "play" || d.dataset.intro === "short";
const phoneQuery = "(max-width: 767.98px)";

function colors(): string[] {
  const cs = getComputedStyle(d);
  const v = (name: string, fallback: string) => cs.getPropertyValue(name).trim() || fallback;
  return [
    v("--grid-0", "#161b22"),
    v("--grid-1", "#0e4429"),
    v("--grid-2", "#006d32"),
    v("--grid-3", "#26a641"),
    v("--grid-4", "#39d353"),
    v("--bg", "#0d1117"),
  ];
}

/** Where GRID's face lives once the intro is over: the Omnibar pill's face (desktop) or the dock's GRID button. */
function target(vw: number, vh: number): Target {
  for (const el of document.querySelectorAll("[data-grid-face-home]")) {
    const r = el.getBoundingClientRect();
    if (r.width > 0 && r.height > 0) return { x: r.left + r.width / 2, y: r.top + r.height / 2, s: r.width };
  }
  return { x: vw / 2, y: vh - 44, s: 22 };
}

const fmt = (n: number) => Math.round(n).toLocaleString("en-US");

function start() {
  const I = w.__intro;
  const overlay = document.getElementById("intro");
  const stage = overlay?.querySelector<HTMLElement>("[data-intro-stage]");
  if (!I || !overlay || !stage || !playing()) return;
  const join = Date.now() - I.t0;
  if (join > CLAIM_BY[I.kind]) return; // the CSS fallback has the stage

  const phone = matchMedia(phoneQuery).matches;
  const vw = innerWidth;
  const vh = innerHeight;
  const dpr = Math.min(2, devicePixelRatio || 1);
  const levels = stage.dataset.levels ?? "";
  const rain = new Uint8Array(371);
  for (let i = 0; i < rain.length; i++) rain[i] = Math.min(4, Number(levels[i] ?? 0) || 0);
  const scene: Scene = {
    kind: I.kind,
    phone,
    join,
    t0: I.t0,
    w: vw,
    h: vh,
    dpr,
    rain,
    colors: colors(),
    target: target(vw, vh),
    hairline: stage.dataset.hairline === "1",
  };

  stage.replaceChildren();
  const canvas = document.createElement("canvas");
  canvas.setAttribute("aria-hidden", "true");
  stage.append(canvas);

  let worker: Worker | null = null;
  let main: ReturnType<typeof createRun> | null = null;
  let frame = 0;
  let frozen: number | null = null;
  let done = false;
  const timers: number[] = [];

  const cleanup = (delay = 0) => {
    if (done) return;
    done = true;
    mo.disconnect();
    removeEventListener("resize", onResize);
    timers.forEach(clearTimeout);
    cancelFrame(frame);
    const go = () => {
      worker?.postMessage({ type: "stop" });
      worker = null;
      main = null;
      canvas.remove();
    };
    if (delay) setTimeout(go, delay);
    else go();
  };

  /** Something broke mid-run: end the intro now rather than leave a frozen frame (CSS hides the overlay). */
  const fail = () => {
    if (d.hasAttribute("data-intro-fx") && playing()) d.setAttribute("data-intro", "ended");
    cleanup();
  };

  const claim = (how: "worker" | "main") => {
    if (done) return;
    if (!playing() || Date.now() - I.t0 > CLAIM_BY[I.kind] + 120) return cleanup();
    d.setAttribute("data-intro-fx", how);
    // where the text sits, now that the squares' layout is known
    const geo = main?.geo();
    if (geo) place(geo);
  };

  const place = (g: { py: number; p: number; ry: number; rp: number }) => {
    const rows = phone ? 45 : 80;
    // on <html> (it already allows the head script's attributes): React never hydrates it, so no mismatch
    d.style.setProperty("--say-y", `${Math.round(g.py + rows * g.p + 22)}px`);
    d.style.setProperty("--count-y", `${Math.round(g.ry + 7 * g.rp + 20)}px`);
  };

  // the contribution counter under the rain: ticks up to exactly the number the Activity section prints
  const count = overlay.querySelector<HTMLElement>("[data-intro-count]");
  const finalText = count?.textContent ?? "";
  const total = Number(count?.dataset.total ?? 0);

  let beats: ReturnType<typeof beatsFor> | null = null;
  const tickCount = (t: number) => {
    if (!count || !beats || !total) return;
    const [a, b] = beats.rain;
    if (t >= b || b <= a) count.textContent = finalText;
    else count.textContent = fmt(total * (0.55 + 0.45 * (1 - (1 - clamp01((t - a) / (b - a))) ** 3)));
  };

  // the boot log's status line, filled only from a real, resolved answer
  const statusEl = overlay.querySelector<HTMLElement>("[data-intro-status]");
  if (statusEl && w.__introStatus)
    void w.__introStatus.then((res) => {
      const s = res?.statuses?.[statusEl.dataset.slug ?? ""];
      if (!s?.state) return;
      statusEl.textContent = s.state === "live" && s.latencyMs != null ? `live · ${s.latencyMs} ms` : s.state;
    });

  const loop = () => {
    if (done) return;
    const t = frozen ?? Date.now() - I.t0;
    if (main && frozen == null) main.tick();
    tickCount(t);
    if (t < (beats?.end ?? I.end)) frame = nextFrame(loop) as number;
  };

  const now = () => Date.now();
  if ("transferControlToOffscreen" in canvas && typeof Worker === "function") {
    try {
      const src = new URL(`engine-worker.js${new URL(import.meta.url).search}`, import.meta.url);
      worker = new Worker(src, { type: "module" });
      const off = canvas.transferControlToOffscreen();
      worker.onmessage = (e: MessageEvent<{ type: string }>) => {
        if (e.data.type === "drawn") claim("worker");
        if (e.data.type === "error") fail();
      };
      worker.onerror = () => {
        worker = null;
        fail();
      };
      worker.postMessage({ type: "init", canvas: off, scene }, [off]);
    } catch {
      worker = null;
    }
  }
  if (!worker) {
    const ctx = canvas.getContext("2d");
    if (!ctx) return cleanup();
    main = createRun(canvas, ctx, scene, now);
    main.tick();
    claim("main");
  }
  // the same table the renderer uses, for the counter, the text and the end
  beats = beatsFor(scene.kind, phone, join);
  if (!main) place(geometry({ cols: phone ? 36 : 64, rows: phone ? 45 : 80 }, vw, vh, scene.target));
  frame = nextFrame(loop) as number;

  // the face's home can move once the page has hydrated: look again just before the hand-over
  const remeasure = () => {
    const t = target(innerWidth, innerHeight);
    const dprNow = Math.min(2, devicePixelRatio || 1);
    if (worker) worker.postMessage({ type: "resize", w: innerWidth, h: innerHeight, dpr: dprNow, target: t });
    main?.resize(innerWidth, innerHeight, dprNow, t);
  };
  const onResize = () => remeasure();
  addEventListener("resize", onResize, { passive: true });
  const outAt = beats.out[0] - 150;
  timers.push(window.setTimeout(remeasure, Math.max(0, outAt - (Date.now() - I.t0))));
  // the end: the engine finishes the run itself (the head script's timer is the backstop)
  timers.push(
    window.setTimeout(
      () => {
        if (frozen == null && playing()) d.setAttribute("data-intro", "ended");
      },
      Math.max(0, I.end - (Date.now() - I.t0)),
    ),
  );

  const mo = new MutationObserver(() => {
    const state = d.dataset.intro;
    if (frozen != null && state === "ended") {
      // a frozen test frame must not be ended by the timers
      d.setAttribute("data-intro", I.kind === "short" ? "short" : "play");
      return;
    }
    if (state === "done") cleanup(400);
    else if (state === "ended") {
      const a = document.activeElement;
      if (!a || a === document.body || overlay.contains(a))
        document.getElementById("hero-title")?.focus({ preventScroll: true });
      cleanup();
    } else if (state !== "play" && state !== "short") cleanup();
  });
  mo.observe(d, { attributes: true, attributeFilter: ["data-intro"] });

  I.seek = (ms: number) => {
    frozen = ms;
    cancelFrame(frame);
    if (worker) worker.postMessage({ type: "seek", ms });
    main?.seek(ms);
    tickCount(ms);
    for (const a of document.getAnimations()) {
      const effect = a.effect as KeyframeEffect | null;
      const el = effect?.target;
      if (!el) continue;
      if (overlay.contains(el) || (el === document.body && effect.pseudoElement === "::before")) {
        a.pause();
        a.currentTime = ms;
      }
    }
  };
}

w.__introEngine = { start };
start();
