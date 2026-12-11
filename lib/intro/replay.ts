import { ENGINE_SRC, INTRO_TIMES, REPLAY_KEY } from "./script";

type IntroState = { t0: number; kind: "full" | "short"; end: number; skip: () => void; skippedAt?: number };
type W = Window & { __intro?: IntroState; __introEngine?: { start: () => void } };

/**
 * "Replay intro" (palette, terminal `intro`, the footer link). On the home page it plays again in place: back to the
 * top, the overlay's CSS restarted, the cached engine run once more. Elsewhere it marks the next home page load as a
 * replay and goes there. Either way it is marked as a replay (`data-intro-replay`), so it never counts as a first
 * play. Under reduced motion it does not play at all; returns false so the caller can say so.
 */
export function replayIntro(): boolean {
  if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) return false;
  if (window.location.pathname === "/" && document.getElementById("intro")) {
    replayHere();
    return true;
  }
  try {
    sessionStorage.setItem(REPLAY_KEY, "1");
  } catch {
    return false; // without storage the next load cannot know it was asked for
  }
  // a full load on purpose: the head script decides the intro before the first paint
  // eslint-disable-next-line @next/next/no-location-assign-relative-destination
  window.location.assign("/");
  return true;
}

/** The same steps as the head script (lib/intro/script.ts), for a page that is already open. */
function replayHere() {
  const w = window as W;
  const d = document.documentElement;
  window.scrollTo({ top: 0, behavior: "instant" });
  const phone = window.matchMedia("(max-width: 767.98px)").matches;
  const times = INTRO_TIMES.full;
  const end = phone ? times.phone : times.wide;

  // restart every CSS animation: unmatch the overlay's rules, let the browser see it, match them again
  d.setAttribute("data-intro", "skip");
  d.removeAttribute("data-intro-fx");
  d.setAttribute("data-intro-replay", "");
  d.dataset.introRun = String(Number(d.dataset.introRun ?? 0) + 1);
  void document.getElementById("intro")?.offsetWidth;

  const t0 = Date.now();
  const events = ["pointerdown", "keydown", "wheel", "touchmove", "scroll"] as const;
  const playing = () => d.dataset.intro === "play";
  const off = () => events.forEach((e) => window.removeEventListener(e, skip, true));
  const finish = () => {
    if (playing()) d.setAttribute("data-intro", "ended");
    off();
  };
  const skip = () => {
    if (!playing()) return;
    state.skippedAt = Date.now() - t0;
    d.setAttribute("data-intro", "done");
    off();
  };
  const state: IntroState = { t0, kind: "full", end, skip };
  w.__intro = state;
  d.setAttribute("data-intro", "play");
  // the click that asked for the replay is still on its way: listen from the next frame
  requestAnimationFrame(() => {
    if (playing()) events.forEach((e) => window.addEventListener(e, skip, { capture: true, passive: true }));
  });
  const fallback = phone ? times.fallback.phone : times.fallback.wide;
  window.setTimeout(() => {
    if (!d.hasAttribute("data-intro-fx")) finish();
  }, fallback);
  window.setTimeout(finish, end);

  if (w.__introEngine) w.__introEngine.start();
  else {
    const s = document.createElement("script");
    s.type = "module";
    s.src = ENGINE_SRC;
    document.head.appendChild(s);
  }
}
