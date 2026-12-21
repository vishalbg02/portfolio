import { track } from "@/lib/analytics";
import { parseCursorStyle, type CursorStyle } from "./styles";

export * from "./styles";

export const CURSOR_KEY = "cursor:v1";
export const CURSOR_EVENT = "app:cursor";

const storage = () => {
  try {
    return typeof window === "undefined" ? null : window.localStorage;
  } catch {
    return null;
  }
};

export const readCursorPref = (): CursorStyle =>
  parseCursorStyle(storage()?.getItem(CURSOR_KEY)) ?? "standard";

let current: CursorStyle | null = null;
export const cursorStyle = (): CursorStyle => (current ??= readCursorPref());

export function setCursorStyle(next: CursorStyle) {
  current = next;
  try {
    storage()?.setItem(CURSOR_KEY, next);
  } catch {}
  track("cursor_style", { style: next });
  window.dispatchEvent(new CustomEvent(CURSOR_EVENT, { detail: { style: next } }));
}

export function subscribeCursor(cb: () => void) {
  window.addEventListener(CURSOR_EVENT, cb);
  return () => window.removeEventListener(CURSOR_EVENT, cb);
}
