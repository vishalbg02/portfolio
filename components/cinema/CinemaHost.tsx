"use client";

import { useEffect } from "react";
import { motionAllowed } from "@/lib/prefs";
import { sceneColors, setScene } from "@/lib/cinema/scenes";

const SECTION_IDS = new Set(["work", "experience", "stack", "github", "now", "ask", "arcade", "contact"]);

function armReveals() {
  const io = new IntersectionObserver(
    (entries) => {
      for (const e of entries) {
        if (!e.isIntersecting) continue;
        e.target.setAttribute("data-shown", "");
        io.unobserve(e.target);
      }
    },
    { rootMargin: "0px 0px -12% 0px", threshold: 0.08 },
  );
  const seen = new WeakSet<Element>();
  const take = (el: Element) => {
    if (seen.has(el)) return;
    seen.add(el);
    const r = el.getBoundingClientRect();
    if (r.top < innerHeight * 0.92) el.setAttribute("data-shown", "");
    else io.observe(el);
  };
  const scan = (root: ParentNode) => root.querySelectorAll("[data-reveal]:not([data-shown])").forEach(take);
  scan(document);
  document.documentElement.setAttribute("data-cine", "");
  let queued = false;
  const mo = new MutationObserver(() => {
    if (queued) return;
    queued = true;
    requestAnimationFrame(() => {
      queued = false;
      scan(document);
    });
  });
  mo.observe(document.body, { childList: true, subtree: true });
  return () => {
    io.disconnect();
    mo.disconnect();
  };
}

function armScenes() {
  const visible = new Map<Element, number>();
  let current: Element | null = null;
  const pick = () => {
    let best: Element | null = null;
    let bestDepth = -1;
    for (const [el, depth] of visible) {
      if (depth > bestDepth) {
        best = el;
        bestDepth = depth;
      }
    }
    if (!best || best === current) return;
    current = best;
    const id = best.getAttribute("data-scene") ?? "hero";
    setScene(sceneColors(id, best));
    const anchor = best.closest("section[id]")?.id ?? best.id;
    const hash = SECTION_IDS.has(anchor) ? `#${anchor}` : "";
    if (location.pathname === "/" && location.hash !== hash) {
      history.replaceState(history.state, "", hash ? hash : location.pathname + location.search);
    }
  };
  const depthOf = (el: Element) => {
    let d = 0;
    for (let p = el.parentElement; p; p = p.parentElement) if (p.hasAttribute("data-scene")) d++;
    return d;
  };
  const io = new IntersectionObserver(
    (entries) => {
      for (const e of entries) {
        if (e.isIntersecting) visible.set(e.target, depthOf(e.target));
        else visible.delete(e.target);
      }
      pick();
    },
    { rootMargin: "-48% 0px -48% 0px" },
  );
  const watched = new WeakSet<Element>();
  const scan = () =>
    document.querySelectorAll("[data-scene]").forEach((el) => {
      if (watched.has(el)) return;
      watched.add(el);
      io.observe(el);
    });
  scan();
  const t = window.setInterval(scan, 2500);
  return () => {
    io.disconnect();
    window.clearInterval(t);
  };
}

function armLight(animate: boolean) {
  const root = document.documentElement;
  const lit = new Set<HTMLElement>();
  const io = new IntersectionObserver((entries) => {
    for (const e of entries) {
      const el = e.target as HTMLElement;
      if (e.isIntersecting) lit.add(el);
      else lit.delete(el);
    }
  });
  const watched = new WeakSet<Element>();
  const scan = () =>
    document.querySelectorAll<HTMLElement>("[data-lit],[data-tilt]").forEach((el) => {
      if (watched.has(el)) return;
      watched.add(el);
      io.observe(el);
    });
  scan();
  const scanTimer = window.setInterval(scan, 2000);

  const coarse = matchMedia("(pointer: coarse)").matches;
  let x = innerWidth * 0.5;
  let y = innerHeight * 0.3;
  let dirty = true;
  let raf = 0;
  let frame = 0;

  const paint = () => {
    root.style.setProperty("--mx", `${x.toFixed(0)}px`);
    root.style.setProperty("--my", `${y.toFixed(0)}px`);
    for (const el of lit) {
      if (!el.hasAttribute("data-lit")) continue;
      const r = el.getBoundingClientRect();
      el.style.setProperty("--lx", `${(x - r.left).toFixed(0)}px`);
      el.style.setProperty("--ly", `${(y - r.top).toFixed(0)}px`);
    }
  };

  const tick = (now: number) => {
    raf = requestAnimationFrame(tick);
    if (document.hidden) return;
    if (coarse && animate) {
      frame++;
      if (frame % 3) return;
      const s = now / 1000;
      x = innerWidth * (0.5 + 0.38 * Math.sin(s * 0.21));
      y = innerHeight * (0.45 + 0.32 * Math.sin(s * 0.13 + 1.3));
      dirty = true;
    }
    if (!dirty) return;
    dirty = false;
    paint();
  };

  const onMove = (e: PointerEvent) => {
    if (e.pointerType === "touch") return;
    x = e.clientX;
    y = e.clientY;
    dirty = true;
  };
  const onScroll = () => {
    dirty = true;
  };

  const tiltOf = (t: EventTarget | null) =>
    t instanceof Element ? t.closest<HTMLElement>("[data-tilt]") : null;
  let tilted: HTMLElement | null = null;
  const onTilt = (e: PointerEvent) => {
    if (e.pointerType === "touch" || !animate) return;
    const el = tiltOf(e.target);
    if (tilted && tilted !== el) untilt();
    if (!el) return;
    tilted = el;
    const r = el.getBoundingClientRect();
    const px = (e.clientX - r.left) / r.width;
    const py = (e.clientY - r.top) / r.height;
    const max = Number(el.dataset.tilt || 8);
    el.setAttribute("data-tilting", "");
    el.style.setProperty("--ry", `${((px - 0.5) * max * 2).toFixed(2)}deg`);
    el.style.setProperty("--rx", `${((0.5 - py) * max * 2).toFixed(2)}deg`);
    el.style.setProperty("--gx", `${(px * 100).toFixed(1)}%`);
    el.style.setProperty("--gy", `${(py * 100).toFixed(1)}%`);
    el.style.setProperty("--go", "1");
  };
  const untilt = () => {
    if (!tilted) return;
    tilted.removeAttribute("data-tilting");
    tilted.style.setProperty("--rx", "0deg");
    tilted.style.setProperty("--ry", "0deg");
    tilted.style.setProperty("--go", "0");
    tilted = null;
  };
  const onLeave = (e: PointerEvent) => {
    if (tilted && !(e.relatedTarget instanceof Node && tilted.contains(e.relatedTarget))) untilt();
  };

  window.addEventListener("pointermove", onMove, { passive: true });
  window.addEventListener("pointermove", onTilt, { passive: true });
  window.addEventListener("pointerout", onLeave, { passive: true });
  window.addEventListener("scroll", onScroll, { passive: true });
  raf = requestAnimationFrame(tick);
  return () => {
    cancelAnimationFrame(raf);
    io.disconnect();
    window.clearInterval(scanTimer);
    window.removeEventListener("pointermove", onMove);
    window.removeEventListener("pointermove", onTilt);
    window.removeEventListener("pointerout", onLeave);
    window.removeEventListener("scroll", onScroll);
  };
}

function weakDevice() {
  const n = navigator as Navigator & { deviceMemory?: number; connection?: { saveData?: boolean } };
  return (
    (n.hardwareConcurrency ?? 8) <= 4 ||
    (n.deviceMemory ?? 8) <= 4 ||
    matchMedia("(max-width: 767.98px)").matches
  );
}

function canWebGL() {
  try {
    const c = document.createElement("canvas");
    return !!c.getContext("webgl");
  } catch {
    return false;
  }
}

export default function CinemaHost() {
  useEffect(() => {
    const animate = motionAllowed();
    const offs: Array<() => void> = [armReveals(), armScenes(), armLight(animate)];
    let alive = true;
    const n = navigator as Navigator & { connection?: { saveData?: boolean } };
    const saveData = !!n.connection?.saveData;

    const fine = matchMedia("(pointer: fine)").matches;
    if (animate && fine) {
      void import("lenis").then(({ default: Lenis }) => {
        if (!alive) return;
        const lenis = new Lenis({
          autoRaf: true,
          anchors: { offset: -64 },
          autoToggle: true,
          lerp: 0.11,
          stopInertiaOnNavigate: true,
          prevent: (node: HTMLElement) =>
            node instanceof Element &&
            node.matches('[role="dialog"], dialog, [data-scroll-native], [aria-modal="true"], textarea, pre'),
        });
        (window as Window & { __lenis?: unknown }).__lenis = lenis;
        offs.push(() => lenis.destroy());
      });
    }

    const host = document.querySelector<HTMLElement>(".backdrop");
    if (host && !saveData && canWebGL()) {
      const canvas = document.createElement("canvas");
      canvas.setAttribute("aria-hidden", "true");
      host.appendChild(canvas);
      void import("@/lib/cinema/aurora").then(({ startAurora }) => {
        if (!alive) return;
        const stop = startAurora({ canvas, animate, weak: weakDevice() });
        offs.push(() => {
          stop?.();
          canvas.remove();
        });
        if (!stop) canvas.remove();
      });
    }

    return () => {
      alive = false;
      offs.forEach((f) => f());
      document.documentElement.removeAttribute("data-cine");
    };
  }, []);
  return null;
}
