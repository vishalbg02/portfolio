"use client";

import dynamic from "next/dynamic";
import { useCallback, useEffect, useRef, useState, type CSSProperties, type ReactNode } from "react";
import { track } from "@/lib/analytics";
import { WORK_GO_EVENT } from "@/lib/grid/events";
import type { ViewerItem } from "./viewer-types";
import { cn } from "@/lib/utils/cn";
import { identityBg } from "../identity";
import { play } from "@/lib/sound";
import { useStatuses } from "@/lib/status/store";
import { onTryLiveClick } from "@/lib/work/try-live";

const MediaViewer = dynamic(() => import("./MediaViewer").then((m) => m.MediaViewer), { ssr: false });

export type SceneInfo = {
  slug: string;
  name: string;
  beats: number;
  /** For each beat, the index of its still in the viewer (or -1 when the beat is an illustration). */
  beatItem: number[];
};

const PINNED = "(min-width: 1024px) and (prefers-reduced-motion: no-preference)";
/** Re-checks whether the beats should hold (e.g. the full-screen viewer opened or closed). */
const HOLD_EVENT = "work:hold";
/** A site's framing status changed (data-embeddable): the active scene may now load it. */
const LIVE_EVENT = "work:live";
/**
 * Projects whose live site loads by itself when its scene is active on a desktop (no click): the Virtual Tour, and
 * Golden Verdict the day its site allows framing (until then it never gets data-embeddable, and "Try it live" stays).
 */
const AUTO_LIVE = new Set(["virtual-tour", "golden-verdict"]);
const DECK = "(max-width: 1023.98px)";
const clamp = (n: number, lo: number, hi: number) => Math.min(hi, Math.max(lo, n));

/**
 * Drives the Work section. The markup is server-rendered (Scene.tsx); this only moves between scenes and
 * beats and never renders them:
 *  - desktop (pinned): native scroll through the section picks the project (one screen each), and a project change is
 *    a pixel dissolve. No scroll-jacking, no wheel handlers: it only reads where the page is. Inside a project the
 *    beats advance by themselves: the active beat's tick fills over --beat-ms (CSS) and its animationend moves on.
 *    They hold while the pointer is on the media, a keyboard user is inside, the visitor pressed Pause, or something
 *    else has the visitor's attention (a dialog, GRID, the tour, the full-screen viewer, a live site, a hidden tab).
 *  - phone (deck): the card in the middle of the snap row becomes active (its clip plays, the dots follow).
 *  - without JS or with reduced motion: the scenes are plain rows and nothing moves by itself.
 * Keys when the stage has focus: ↑/↓ scenes, ←/→ beats, 1–4 a scene. Everything is also reachable by tab.
 */
export function ShowcaseController({
  scenes,
  viewer,
  children,
}: {
  scenes: SceneInfo[];
  viewer: Record<string, ViewerItem[]>;
  children: ReactNode;
}) {
  const root = useRef<HTMLDivElement>(null);
  const [active, setActive] = useState(0);
  const [paused, setPaused] = useState(false);
  const viewingRef = useRef(false);
  const { statuses } = useStatuses();
  const [viewing, setViewing] = useState<{ slug: string; index: number } | null>(null);
  /** What to give focus back to when the viewer closes: the button that opened it. */
  const opener = useRef<HTMLElement | null>(null);

  useEffect(() => {
    const el = root.current;
    if (!el) return;
    const sceneEls = [...el.querySelectorAll<HTMLElement>(".scene")];
    const pin = el.querySelector<HTMLElement>(".work-pin")!;
    const stick = el.querySelector<HTMLElement>(".work-stick")!;
    const stage = el.querySelector<HTMLElement>(".work-stage")!;
    const pinnedMq = window.matchMedia(PINNED);
    const deckMq = window.matchMedia(DECK);
    const reduceMq = window.matchMedia("(prefers-reduced-motion: reduce)");

    let scene = 0;
    const beat = scenes.map(() => 0);
    const userPaused = new WeakSet<HTMLVideoElement>();
    const userPlayed = new WeakSet<HTMLVideoElement>();
    let onScreen = true;
    let busy = false;
    let again = false;
    let dissolveMod: Promise<typeof import("@/lib/fx/dissolve")> | null = null;

    const navHeight = () =>
      parseFloat(getComputedStyle(document.documentElement).getPropertyValue("--nav-height")) || 56;

    /* ── state → DOM ─────────────────────────────────────────────────────────────────────────── */
    const syncClips = () => {
      el.querySelectorAll<HTMLVideoElement>("video[data-clip]").forEach((v) => {
        const card = v.closest<HTMLElement>(".scene");
        const shown = Boolean(card?.hasAttribute("data-active")) && v.offsetParent !== null;
        const want = onScreen && shown && ((!reduceMq.matches && !userPaused.has(v)) || userPlayed.has(v));
        if (want && v.paused) void v.play().catch(() => {});
        else if (!want && !v.paused) v.pause();
        const btn = v.parentElement?.querySelector<HTMLButtonElement>("[data-clip-toggle]");
        if (btn) {
          const playing = want;
          btn.setAttribute("aria-label", playing ? "Pause video" : "Play video");
          btn.setAttribute("aria-pressed", String(playing));
          btn.querySelector("[data-clip-label]")!.textContent = playing ? "Pause" : "Play";
          btn.querySelector("[data-clip-icon]")!.textContent = playing ? "❚❚" : "▶";
        }
      });
    };

    /**
     * The Virtual Tour's real site loads by itself while its scene is active on a desktop (pinned, so ≥ 1024 px with
     * motion allowed), unless the visitor asked to save data; it is removed again (page, memory, connections) as soon
     * as the scene is left. Any live frame of a scene that is not active goes the same way.
     */
    let liveMod: Promise<typeof import("@/lib/work/live-embed")> | null = null;
    const syncLive = () => {
      const save =
        (navigator as Navigator & { connection?: { saveData?: boolean } }).connection?.saveData === true;
      sceneEls.forEach((card, k) => {
        const slot = [...card.querySelectorAll<HTMLElement>("[data-live-slot]")].find(
          (s) => s.parentElement!.offsetParent !== null,
        );
        const loaded = card.querySelector("[data-live-slot] iframe") !== null;
        const want =
          k === scene &&
          onScreen &&
          pinnedMq.matches &&
          !save &&
          AUTO_LIVE.has(card.dataset.project ?? "") &&
          card.dataset.embeddable === "true" &&
          slot !== undefined;
        if (!want && !loaded) return;
        liveMod ??= import("@/lib/work/live-embed");
        void liveMod.then(({ launchLiveEmbed, unloadLiveEmbed }) => {
          if (want && slot) {
            const btn = card.querySelector<HTMLElement>("[data-live-launch]");
            if (
              btn &&
              launchLiveEmbed(
                slot,
                btn.dataset.liveLaunch!,
                btn.dataset.liveTitle ?? "The live site",
                slot.dataset.liveChip,
              )
            ) {
              card.dataset.liveAuto = "";
            }
          } else if (k !== scene || !onScreen || !pinnedMq.matches) {
            card.querySelectorAll<HTMLElement>("[data-live-slot]").forEach(unloadLiveEmbed);
            delete card.dataset.liveAuto;
          }
          updateHold();
        });
      });
    };

    const setBeat = (i: number, j: number) => {
      const card = sceneEls[i];
      if (!card) return;
      beat[i] = j;
      card.querySelectorAll<HTMLElement>(".beat, .beat-list li").forEach((n) => {
        n.toggleAttribute("data-active", Number(n.dataset.beat) === j);
      });
      card.querySelectorAll<HTMLButtonElement>("[data-beat-go]").forEach((b) => {
        if (Number(b.dataset.beatGo) === j) b.setAttribute("aria-current", "step");
        else b.removeAttribute("aria-current");
      });
    };

    const showScene = (i: number, announce = true) => {
      const changed = i !== scene;
      scene = i;
      sceneEls.forEach((card, k) => {
        card.toggleAttribute("data-active", k === i);
        card.toggleAttribute("data-warm", Math.abs(k - i) === 1);
      });
      setActive(i);
      syncClips();
      syncLive();
      // what is on screen changed without a scroll: the Omnibar checks it is not now over a control
      // (LAYOUT_EVENT in lib/grid/overlap.ts, written out here: importing that module splits a shared chunk into the
      // home page's critical path, which costs simulated LCP)
      if (changed) window.dispatchEvent(new Event("layout:shift"));
      if (changed && announce) {
        track("scene_view", { project: scenes[i]!.slug });
        play("click");
      }
    };

    /* ── scroll → scene and beat (desktop) ───────────────────────────────────────────────────── */
    const range = () => Math.max(1, pin.offsetHeight - stick.offsetHeight);
    const pinTop = () => pin.getBoundingClientRect().top + window.scrollY - navHeight();

    /** The project the scroll position is on (beats are not scroll-driven). */
    const read = () => {
      const p = clamp((window.scrollY - pinTop()) / range(), 0, 1);
      const n = scenes.length;
      return Math.min(n - 1, Math.floor(p * n));
    };

    const follow = async () => {
      if (!pinnedMq.matches) return;
      if (busy) {
        again = true;
        return;
      }
      const s = read();
      if (s !== scene) {
        busy = true;
        dissolveMod ??= import("@/lib/fx/dissolve");
        try {
          const { dissolve } = await dissolveMod;
          await dissolve(stage, () => {
            showScene(s);
            setBeat(s, beat[s]!);
          });
        } finally {
          busy = false;
        }
        if (again) {
          again = false;
          void follow();
        }
      }
    };

    /* ── beats advance by themselves (desktop) ───────────────────────────────────────────────── */
    const onTickEnd = (e: AnimationEvent) => {
      if (e.animationName !== "beat-fill" || !pinnedMq.matches) return;
      const card = (e.target as HTMLElement).closest<HTMLElement>(".scene");
      const i = Number(card?.dataset.scene);
      if (i !== scene) return;
      setBeat(i, (beat[i]! + 1) % scenes[i]!.beats);
    };
    // Something else has the visitor's attention: hold the beats (the tick's animation pauses in CSS).
    const updateHold = () => {
      const html = document.documentElement;
      const live = [...el.querySelectorAll<HTMLElement>("[data-live-slot]")].some((x) => !x.hidden);
      const hold =
        document.hidden ||
        !onScreen ||
        live ||
        viewingRef.current ||
        html.dataset.gridPanel === "open" ||
        html.hasAttribute("data-tour-active") ||
        document.querySelector('[role="dialog"], [role="alertdialog"], dialog[open]') !== null;
      stage.toggleAttribute("data-hold", hold);
    };

    let raf = 0;
    const onScroll = () => {
      if (raf) return;
      raf = requestAnimationFrame(() => {
        raf = 0;
        void follow();
      });
    };

    /* ── going somewhere ─────────────────────────────────────────────────────────────────────── */
    const behavior = (): ScrollBehavior => (reduceMq.matches ? "auto" : "smooth");
    const goScene = (i: number, j = 0) => {
      const n = scenes.length;
      const k = clamp(i, 0, n - 1);
      if (pinnedMq.matches) {
        // the beat is shown when the dissolve lands on the project (or at once, if it is already there)
        beat[k] = clamp(j, 0, scenes[k]!.beats - 1);
        if (k === scene) setBeat(k, beat[k]!);
        window.scrollTo({ top: pinTop() + ((k + 0.5) / n) * range(), behavior: behavior() });
      } else if (deckMq.matches) {
        sceneEls[k]!.scrollIntoView({ behavior: behavior(), inline: "center", block: "nearest" });
      } else {
        sceneEls[k]!.scrollIntoView({ behavior: behavior(), block: "start" });
      }
    };

    /* ── events ──────────────────────────────────────────────────────────────────────────────── */
    const onClick = (e: MouseEvent) => {
      const t = e.target as HTMLElement;
      const go = t.closest<HTMLElement>("[data-go]");
      if (go) return goScene(Number(go.dataset.go));

      const bg = t.closest<HTMLElement>("[data-beat-go]");
      if (bg) {
        const card = bg.closest<HTMLElement>(".scene")!;
        setBeat(Number(card.dataset.scene), Number(bg.dataset.beatGo));
        return;
      }

      const toggle = t.closest<HTMLElement>("[data-clip-toggle]");
      if (toggle) {
        const v = toggle.parentElement?.querySelector<HTMLVideoElement>("video");
        if (v) {
          if (v.paused) {
            userPaused.delete(v);
            userPlayed.add(v);
          } else {
            userPlayed.delete(v);
            userPaused.add(v);
          }
          syncClips();
        }
        return;
      }

      // "Try it live": the pop-up must open inside this click
      if (onTryLiveClick(t, (project, size) => track("try_live", { project, size }))) return;

      const live = t.closest<HTMLElement>("[data-live-launch]");
      if (live) {
        const card = live.closest<HTMLElement>(".scene")!;
        const slot = [...card.querySelectorAll<HTMLElement>("[data-live-slot]")].find(
          (s) => s.parentElement!.offsetParent !== null,
        );
        if (slot) {
          void import("@/lib/work/live-embed").then(({ launchLiveEmbed }) => {
            if (launchLiveEmbed(slot, live.dataset.liveLaunch!, live.dataset.liveTitle ?? "The live site")) {
              track("demo_launch", { project: card.dataset.project ?? "" });
              updateHold();
            }
          });
        }
        return;
      }

      const open = t.closest<HTMLElement>("[data-viewer-open]");
      const hero = t.closest<HTMLElement>(".scene-hero");
      const target = open ?? (deckMq.matches ? hero : null);
      if (target) {
        const card = target.closest<HTMLElement>(".scene")!;
        const i = Number(card.dataset.scene);
        const slug = scenes[i]!.slug;
        if (!viewer[slug]?.length) return;
        const start = scenes[i]!.beatItem[beat[i]!] ?? -1;
        // a tap on the media has no button to return to: use the card's full-screen button
        opener.current = open ?? card.querySelector<HTMLElement>("[data-viewer-open]");
        setViewing({ slug, index: Math.max(0, start) });
        track("media_fullscreen", { project: slug });
      }
    };

    const onKey = (e: KeyboardEvent) => {
      if (e.altKey || e.ctrlKey || e.metaKey) return;
      if (e.key === "Escape") {
        const shield = el.querySelector<HTMLElement>("[data-live-shield][hidden]");
        if (shield) {
          shield.hidden = false;
          shield.focus();
          return;
        }
      }
      const n = scenes.length;
      if (/^[1-9]$/.test(e.key) && Number(e.key) <= n && e.target === stage) {
        e.preventDefault();
        return goScene(Number(e.key) - 1);
      }
      if (!pinnedMq.matches || e.target !== stage) return;
      const b = scenes[scene]!.beats;
      if (e.key === "ArrowDown") {
        e.preventDefault();
        goScene(scene + 1);
      } else if (e.key === "ArrowUp") {
        e.preventDefault();
        goScene(scene - 1);
      } else if (e.key === "ArrowRight") {
        e.preventDefault();
        if (beat[scene]! < b - 1) setBeat(scene, beat[scene]! + 1);
        else goScene(scene + 1);
      } else if (e.key === "ArrowLeft") {
        e.preventDefault();
        if (beat[scene]! > 0) setBeat(scene, beat[scene]! - 1);
        else if (scene > 0) goScene(scene - 1, scenes[scene - 1]!.beats - 1);
      }
    };

    // GRID can ask to show a project ("walk me through Talnio"): same movement as the dots and keys.
    const onWorkGo = (e: Event) => {
      const d = (e as CustomEvent<{ slug?: string; beat?: number }>).detail;
      const i = scenes.findIndex((s) => s.slug === d?.slug);
      if (i < 0) return;
      const j = d?.beat ?? 0;
      goScene(i, j);
      if (!pinnedMq.matches && j > 0) setBeat(i, j);
    };

    el.addEventListener("click", onClick);
    el.addEventListener("keydown", onKey);
    el.addEventListener("animationend", onTickEnd);
    window.addEventListener(WORK_GO_EVENT, onWorkGo);
    window.addEventListener(HOLD_EVENT, updateHold);
    window.addEventListener(LIVE_EVENT, syncLive);
    document.addEventListener("visibilitychange", updateHold);
    // GRID's panel and the tour mark <html>; dialogs (Radix, the terminal, the viewer) are added to <body>
    const holdMo = new MutationObserver(updateHold);
    holdMo.observe(document.documentElement, {
      attributes: true,
      attributeFilter: ["data-grid-panel", "data-tour-active"],
    });
    holdMo.observe(document.body, { childList: true });

    /* ── observers ───────────────────────────────────────────────────────────────────────────── */
    // Read the page's scroll only while the section is near the viewport.
    let listening = false;
    const listen = (on: boolean) => {
      if (on === listening) return;
      listening = on;
      if (on) window.addEventListener("scroll", onScroll, { passive: true });
      else window.removeEventListener("scroll", onScroll);
    };
    const nearIo = new IntersectionObserver(
      ([entry]) => {
        onScreen = Boolean(entry?.isIntersecting);
        listen(onScreen && pinnedMq.matches);
        if (onScreen) onScroll();
        syncClips();
        syncLive();
        updateHold();
      },
      { rootMargin: "200px 0px" },
    );
    nearIo.observe(el);

    // A clip's poster is fetched only when its card is about to be seen (see MediaClip): a screen ahead on the page,
    // a swipe or two along the deck. Until then the box is the frame's own colour at the right size.
    const posterIo = new IntersectionObserver(
      (entries) => {
        for (const e of entries) {
          if (!e.isIntersecting) continue;
          const t = e.target as HTMLElement;
          if (t instanceof HTMLVideoElement && t.dataset.poster) {
            t.poster = t.dataset.poster;
            delete t.dataset.poster;
          } else if (t.matches("picture[data-deferred]")) {
            // a deferred still (MediaStill defer): sources first, so the browser picks AVIF/WebP, then the img
            t.querySelectorAll<HTMLSourceElement>("source[data-srcset]").forEach((src) => {
              src.srcset = src.dataset.srcset!;
              delete src.dataset.srcset;
            });
            const img = t.querySelector<HTMLImageElement>("img[data-src]");
            if (img) {
              img.src = img.dataset.src!;
              delete img.dataset.src;
            }
            delete t.dataset.deferred;
          }
          posterIo.unobserve(t);
        }
      },
      { rootMargin: "300px 500px" },
    );
    el.querySelectorAll<HTMLElement>("video[data-poster], picture[data-deferred]").forEach((v) =>
      posterIo.observe(v),
    );

    // Deck: the card in the middle of the snap row is the active one.
    const deckIo = new IntersectionObserver(
      (entries) => {
        if (!deckMq.matches) return;
        for (const e of entries) {
          if (e.isIntersecting) showScene(sceneEls.indexOf(e.target as HTMLElement));
        }
      },
      { root: el.querySelector(".work-scenes"), threshold: 0.6 },
    );
    sceneEls.forEach((card) => deckIo.observe(card));

    const onMode = () => {
      listen(onScreen && pinnedMq.matches);
      if (pinnedMq.matches) onScroll();
      syncClips();
      syncLive();
    };
    pinnedMq.addEventListener("change", onMode);
    deckMq.addEventListener("change", onMode);
    reduceMq.addEventListener("change", onMode);
    window.addEventListener("resize", syncClips);

    onMode();
    return () => {
      el.removeEventListener("click", onClick);
      el.removeEventListener("keydown", onKey);
      el.removeEventListener("animationend", onTickEnd);
      window.removeEventListener(WORK_GO_EVENT, onWorkGo);
      window.removeEventListener(HOLD_EVENT, updateHold);
      window.removeEventListener(LIVE_EVENT, syncLive);
      document.removeEventListener("visibilitychange", updateHold);
      holdMo.disconnect();
      nearIo.disconnect();
      posterIo.disconnect();
      deckIo.disconnect();
      listen(false);
      cancelAnimationFrame(raf);
      pinnedMq.removeEventListener("change", onMode);
      deckMq.removeEventListener("change", onMode);
      reduceMq.removeEventListener("change", onMode);
      window.removeEventListener("resize", syncClips);
      el.querySelectorAll("video").forEach((v) => v.pause());
      el.querySelectorAll("[data-live-slot] iframe, [data-live-shield]").forEach((n) => n.remove());
    };
  }, [scenes, viewer]);

  // the full-screen viewer holds the beats too
  useEffect(() => {
    viewingRef.current = viewing !== null;
    window.dispatchEvent(new Event(HOLD_EVENT));
  }, [viewing]);

  // a project whose site allows framing (and is up) gets its "Launch live site" button (CSS: [data-embeddable])
  useEffect(() => {
    root.current?.querySelectorAll<HTMLElement>(".scene").forEach((card) => {
      const st = statuses[card.dataset.project ?? ""];
      if (st?.embeddable === true && st.state !== "offline") card.dataset.embeddable = "true";
      else delete card.dataset.embeddable;
    });
    window.dispatchEvent(new Event(LIVE_EVENT));
  }, [statuses]);

  const close = useCallback(() => {
    setViewing(null);
    const back = opener.current;
    opener.current = null;
    // after the dialog has unmounted
    window.requestAnimationFrame(() => back?.focus());
  }, []);

  return (
    <>
      <div ref={root} className="work" style={{ "--scenes": scenes.length } as CSSProperties}>
        <div className="work-pin">
          <div className="work-stick">
            <div
              className="work-stage"
              data-paused={paused ? "" : undefined}
              tabIndex={0}
              role="group"
              aria-roledescription="project showcase"
              aria-label={`Selected work, ${scenes.length} projects. With this focused, use the arrow keys or the numbers 1 to ${scenes.length}.`}
            >
              <div className="work-scenes" tabIndex={-1}>
                {children}
              </div>
              <nav className="work-index" aria-label="Projects">
                <span aria-hidden="true" className="work-count font-mono text-xs text-muted">
                  {String(active + 1).padStart(2, "0")} / {String(scenes.length).padStart(2, "0")}
                </span>
                <button
                  type="button"
                  className="work-pause"
                  aria-pressed={paused}
                  aria-label={paused ? "Play the screens" : "Pause the screens"}
                  onClick={() => setPaused((p) => !p)}
                >
                  <span aria-hidden="true">{paused ? "▶" : "❚❚"}</span>
                </button>
                {scenes.map((s, i) => (
                  <button
                    key={s.slug}
                    type="button"
                    data-go={i}
                    aria-label={`${String(i + 1).padStart(2, "0")} ${s.name}`}
                    aria-current={i === active ? "true" : undefined}
                  >
                    <span
                      aria-hidden="true"
                      data-on={i === active}
                      className={cn("sq", identityBg[s.slug as keyof typeof identityBg])}
                    />
                  </button>
                ))}
              </nav>
            </div>
          </div>
        </div>
      </div>
      {viewing ? (
        <MediaViewer
          name={scenes.find((s) => s.slug === viewing.slug)!.name}
          items={viewer[viewing.slug]!}
          start={viewing.index}
          onClose={close}
        />
      ) : null}
    </>
  );
}
