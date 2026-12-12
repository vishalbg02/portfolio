"use client";

import { useEffect, useRef, useState } from "react";
import { GridFace } from "@/components/grid/GridFace";
import { track } from "@/lib/analytics";
import { openGrid } from "@/lib/grid/events";
import { BEATS } from "@/lib/intro/engine/timeline";
import { initSound, play } from "@/lib/sound";
import { startTour } from "@/lib/tour/events";

const GREETED = "intro:greeted";
const STAY_MS = 8000;
const IDLE_MS = 7000;

type IntroState = { t0: number; kind: "full" | "short"; skippedAt?: number };
const intro = () => (window as Window & { __intro?: IntroState }).__intro;
const phone = () => window.matchMedia("(max-width: 767.98px)").matches;

/** Which beat a moment falls in (for intro_skipped). */
export function beatAt(ms: number, kind: "full" | "short", onPhone: boolean): string {
  const b = kind === "short" ? BEATS.short : onPhone ? BEATS.phone : BEATS.wide;
  if (kind === "full" && ms < b.rain[0]) return "boot";
  if (kind === "full" && ms < b.hi[0]) return "rain";
  if (ms < b.grid[0]) return "hi";
  if (ms < b.out[0]) return "grid";
  return "handover";
}

/**
 * The part of the opening sequence that needs JavaScript (docs/INTRO.md), loaded only when it plays (one per run):
 *  - analytics, no personal data: intro_played {kind, engine} (or intro_replay), intro_skipped {kind, beat, ms},
 *    intro_completed {kind}, intro_greeting_click;
 *  - after a full intro only: GRID's one-time greeting by its home (the Omnibar; the dock on a phone), with Ask GRID
 *    and Take the tour. It goes after 6 s or at any interaction, and never comes back in the same session;
 *  - sound, only if it is on AND there was a gesture on this page (so in practice on a replay): a soft tick per boot
 *    line and a chime on "Hi".
 */
export default function IntroEnhancer() {
  const [show, setShow] = useState(false);
  const box = useRef<HTMLDivElement>(null);

  // analytics, the greeting and the sound, all from the same clock as the sequence
  useEffect(() => {
    const html = document.documentElement;
    const I = intro();
    if (!I) return;
    const kind = I.kind;
    const replay = html.hasAttribute("data-intro-replay");
    const timers: number[] = [];
    const at = (ms: number, fn: () => void) =>
      timers.push(window.setTimeout(fn, Math.max(0, ms - (Date.now() - I.t0))));

    let reported = false;
    const reportPlay = () => {
      if (reported) return;
      reported = true;
      if (replay) track("intro_replay");
      else track("intro_played", { kind, engine: html.dataset.introFx ?? "css" });
    };
    // the engine takes the stage within 1.4 s, or the CSS fallback plays
    at(1500, reportPlay);

    let greeted = false;
    let idleTimer = 0;
    const activity = ["pointerdown", "keydown", "wheel", "touchstart", "scroll"] as const;
    const disarm = () => {
      window.clearTimeout(idleTimer);
      activity.forEach((e) => window.removeEventListener(e, rearm, true));
    };
    const reveal = () => {
      disarm();
      try {
        if (sessionStorage.getItem(GREETED)) return;
        sessionStorage.setItem(GREETED, "1");
      } catch {}
      if (window.scrollY > window.innerHeight * 0.5) return;
      setShow(true);
    };
    const rearm = () => {
      window.clearTimeout(idleTimer);
      idleTimer = window.setTimeout(reveal, IDLE_MS);
    };
    const greet = () => {
      if (greeted || kind !== "full") return;
      greeted = true;
      activity.forEach((e) => window.addEventListener(e, rearm, { capture: true, passive: true }));
      rearm();
    };

    const settle = () => {
      const state = html.dataset.intro;
      if (state === "done") {
        reportPlay();
        const ms = I.skippedAt ?? Date.now() - I.t0;
        track("intro_skipped", { kind, beat: beatAt(ms, kind, phone()), ms });
        timers.forEach(clearTimeout);
        return true;
      }
      if (state === "ended") {
        reportPlay();
        track("intro_completed", { kind });
        greet();
        return true;
      }
      return false;
    };
    const mo = new MutationObserver(() => {
      if (settle()) mo.disconnect();
    });
    if (!settle()) mo.observe(html, { attributes: true, attributeFilter: ["data-intro"] });

    if (kind === "full") {
      initSound();
      const b = phone() ? BEATS.phone : BEATS.wide;
      const line = phone() ? 110 : 120;
      const soon = (ms: number, cue: "tick" | "chime") => {
        if (ms >= Date.now() - I.t0) at(ms, () => play(cue)); // never a late burst of past cues
      };
      for (let i = 0; i < 5; i++) soon(i * line, "tick");
      soon(b.hi[0] + 400, "chime");
    }
    return () => {
      mo.disconnect();
      disarm();
      timers.forEach(clearTimeout);
    };
  }, []);

  // it goes by itself, or at any interaction outside it
  useEffect(() => {
    if (!show) return;
    const close = () => setShow(false);
    const t = window.setTimeout(close, STAY_MS);
    const outside = (e: Event) => {
      if (!box.current?.contains(e.target as Node)) close();
    };
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape" || !box.current?.contains(e.target as Node)) close();
    };
    window.addEventListener("pointerdown", outside, true);
    window.addEventListener("keydown", onKey, true);
    window.addEventListener("wheel", close, { passive: true });
    window.addEventListener("scroll", close, { passive: true });
    return () => {
      window.clearTimeout(t);
      window.removeEventListener("pointerdown", outside, true);
      window.removeEventListener("keydown", onKey, true);
      window.removeEventListener("wheel", close);
      window.removeEventListener("scroll", close);
    };
  }, [show]);

  if (!show) return null;
  const choose = (choice: "ask" | "tour") => {
    track("intro_greeting_click", { choice });
    setShow(false);
    if (choice === "ask") openGrid({});
    else startTour();
  };
  return (
    <div
      ref={box}
      role="status"
      aria-live="polite"
      className="intro-greeting px-shadow"
      data-intro-greeting=""
    >
      <div className="flex items-start gap-3">
        <GridFace state="speaking" size={20} className="mt-0.5" />
        <p className="min-w-0 flex-1 text-sm text-text">
          Hi, I&apos;m GRID, Vishal&apos;s AI. Ask me anything, or take the 60-second tour.
        </p>
        <button
          type="button"
          aria-label="Dismiss"
          onClick={() => setShow(false)}
          className="-mt-1 -mr-1 grid size-7 shrink-0 place-items-center rounded-sm text-muted hover:text-text pointer-coarse:size-11"
        >
          <span aria-hidden="true">×</span>
        </button>
      </div>
      <div className="mt-3 flex flex-wrap gap-2 pl-8">
        <button type="button" className="intro-chip intro-chip-on" onClick={() => choose("ask")}>
          Ask GRID
        </button>
        <button type="button" className="intro-chip" onClick={() => choose("tour")}>
          Take the tour
        </button>
      </div>
    </div>
  );
}
