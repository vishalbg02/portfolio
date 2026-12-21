"use client";

import { useMemo } from "react";

export const CURSOR_SIGNAL = "app:cursor-signal";
export const CURSOR_HOLD = "cursor:hold";
export const FLASH_MS = 1200;

export type CursorSignal = { flash: string; ms?: number };

export function cursorSignal(signal: CursorSignal) {
  if (typeof window === "undefined") return;
  window.dispatchEvent(new CustomEvent<CursorSignal>(CURSOR_SIGNAL, { detail: signal }));
}

export function useCursor() {
  return useMemo(() => ({ flash: (label: string, ms = FLASH_MS) => cursorSignal({ flash: label, ms }) }), []);
}
