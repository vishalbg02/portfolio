/**
 * One pointer loop for the whole page: a single passive `pointermove` listener and a single rAF that runs only while
 * something is subscribed and the pointer has moved. Subscribers (the cursor, section effects) get the latest state
 * once per frame. Hidden tabs pause it. Nothing here touches layout.
 */
export type PointerState = {
  x: number;
  y: number;
  /** "mouse" | "pen" | "touch" (the last pointer that moved). */
  type: string;
  pressed: boolean;
  /** The element under the pointer (from the event: no hit-testing per frame). */
  target: Element | null;
};
export type PointerSubscriber = (s: PointerState) => void;
export type FrameTicker = (now: number) => boolean;

const subs = new Set<PointerSubscriber>();
const tickers = new Set<FrameTicker>();
const state: PointerState = { x: -1, y: -1, type: "mouse", pressed: false, target: null };
let raf = 0;
let dirty = false;
let attached = false;

const flush = (now: number) => {
  raf = 0;
  if (document.hidden) return;
  if (dirty) {
    dirty = false;
    for (const cb of subs) cb(state);
  }
  for (const tick of tickers) if (!tick(now)) tickers.delete(tick);
  if (tickers.size) raf = requestAnimationFrame(flush);
};
const schedule = () => {
  dirty = true;
  if (!raf && !document.hidden) raf = requestAnimationFrame(flush);
};

const onMove = (e: PointerEvent) => {
  state.x = e.clientX;
  state.y = e.clientY;
  state.type = e.pointerType || "mouse";
  state.target = e.target instanceof Element ? e.target : null;
  schedule();
};
const onDown = (e: PointerEvent) => {
  state.pressed = true;
  onMove(e);
};
const onUp = (e: PointerEvent) => {
  state.pressed = false;
  onMove(e);
};
const onVisible = () => {
  if (document.hidden) return;
  if (dirty) schedule();
  else if (tickers.size && !raf) raf = requestAnimationFrame(flush);
};

function attach() {
  if (attached) return;
  attached = true;
  window.addEventListener("pointermove", onMove, { passive: true });
  window.addEventListener("pointerdown", onDown, { passive: true });
  window.addEventListener("pointerup", onUp, { passive: true });
  document.addEventListener("visibilitychange", onVisible);
}
function detach() {
  if (!attached) return;
  attached = false;
  window.removeEventListener("pointermove", onMove);
  window.removeEventListener("pointerdown", onDown);
  window.removeEventListener("pointerup", onUp);
  document.removeEventListener("visibilitychange", onVisible);
  cancelAnimationFrame(raf);
  raf = 0;
  dirty = false;
  tickers.clear();
}

/**
 * Calls `cb` once per frame while the pointer moves, and once on the next frame if the pointer is already somewhere
 * (an effect that loads under a still pointer starts from where it is). Returns the unsubscribe; the listeners go with
 * the last one.
 */
export function subscribePointer(cb: PointerSubscriber): () => void {
  subs.add(cb);
  attach();
  if (state.x >= 0) {
    // the page may have scrolled under the pointer since it last moved: ask what is under it now (once)
    state.target = document.elementFromPoint(state.x, state.y) ?? state.target;
    schedule();
  }
  return () => {
    subs.delete(cb);
    if (!subs.size) detach();
  };
}

export function requestTick(tick: FrameTicker) {
  tickers.add(tick);
  if (!raf && !document.hidden) raf = requestAnimationFrame(flush);
}

/** The last known pointer state (x/y are -1 before the first move). */
export const pointerState = (): Readonly<PointerState> => state;
