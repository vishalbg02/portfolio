import { track } from "@/lib/analytics";

/**
 * Which pointer a visitor wants: the site's signature cursor (default where it can run) or their own system cursor
 * ("classic"). Some people rely on an enlarged or high-contrast OS cursor, so the choice is one command away
 * (palette, terminal `cursor classic`) and remembered in this browser only. Same pattern as lib/sound.ts.
 */
export const CURSOR_KEY = "cursor:v1";
export const CURSOR_EVENT = "app:cursor";
export type CursorStyle = "signature" | "classic";

const storage = () => {
  try {
    return typeof window === "undefined" ? null : window.localStorage;
  } catch {
    return null;
  }
};

/** The saved choice; anything else (nothing saved, storage blocked) means signature. */
export const readCursorPref = (): CursorStyle =>
  storage()?.getItem(CURSOR_KEY) === "classic" ? "classic" : "signature";

let current: CursorStyle | null = null;
export const cursorStyle = (): CursorStyle => (current ??= readCursorPref());

export function setCursorStyle(next: CursorStyle) {
  current = next;
  try {
    storage()?.setItem(CURSOR_KEY, next);
  } catch {
    /* blocked: it holds for this visit */
  }
  track("cursor_classic", { on: next === "classic" });
  window.dispatchEvent(new CustomEvent(CURSOR_EVENT, { detail: { style: next } }));
}

export function subscribeCursor(cb: () => void) {
  window.addEventListener(CURSOR_EVENT, cb);
  return () => window.removeEventListener(CURSOR_EVENT, cb);
}
