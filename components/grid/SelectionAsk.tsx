"use client";

import { useEffect, useState } from "react";
import { openGrid } from "@/lib/grid/events";

type Bubble = { x: number; y: number; below: boolean; atCursor: boolean; text: string };

const CURSOR_FRESH_MS = 900;

export function chipSpot(
  pointer: { x: number; y: number; at: number } | null,
  rect: { left: number; top: number; width: number; bottom: number },
  now: number,
  view: { w: number; h: number },
): { x: number; y: number; below: boolean; atCursor: boolean } {
  if (pointer && now - pointer.at < CURSOR_FRESH_MS)
    return {
      x: clamp(pointer.x + 14, 8, view.w - 190),
      y: clamp(pointer.y + 14, 8, view.h - 40),
      below: true,
      atCursor: true,
    };
  const below = rect.top < 56;
  return {
    x: clamp(rect.left + rect.width / 2, 96, view.w - 96),
    y: below ? rect.bottom + 8 : rect.top - 8,
    below,
    atCursor: false,
  };
}

const clamp = (n: number, lo: number, hi: number) => Math.min(hi, Math.max(lo, n));

/**
 * Select a sentence on the page and an "Ask GRID about this" chip appears next to the cursor. Mouse and trackpad only:
 * on a phone the system's own selection menu sits in the same place. Ignores form fields, dialogs and the chat itself.
 */
export function SelectionAsk() {
  const [bubble, setBubble] = useState<Bubble | null>(null);

  useEffect(() => {
    if (window.matchMedia("(pointer: coarse)").matches) return;
    let timer: ReturnType<typeof setTimeout> | undefined;
    let last: { x: number; y: number; at: number } | null = null;
    const check = () => {
      const sel = window.getSelection();
      const text = sel?.toString().replace(/\s+/g, " ").trim() ?? "";
      const host = sel?.anchorNode?.parentElement;
      if (!sel || sel.isCollapsed || text.length < 12 || text.length > 280 || !host) return setBubble(null);
      if (
        host.closest(
          "input, textarea, [contenteditable], [role=dialog], [data-grid-sheet], [data-testid='tour']",
        )
      )
        return setBubble(null);
      const spot = chipSpot(last, sel.getRangeAt(0).getBoundingClientRect(), performance.now(), {
        w: window.innerWidth,
        h: window.innerHeight,
      });
      setBubble({ ...spot, text });
    };
    const onChange = () => {
      clearTimeout(timer);
      timer = setTimeout(check, 160);
    };
    const onUp = (e: PointerEvent) => {
      last = { x: e.clientX, y: e.clientY, at: performance.now() };
      onChange();
    };
    const hide = () => setBubble(null);
    document.addEventListener("selectionchange", onChange);
    document.addEventListener("pointerup", onUp, true);
    window.addEventListener("scroll", hide, { passive: true });
    return () => {
      clearTimeout(timer);
      document.removeEventListener("selectionchange", onChange);
      document.removeEventListener("pointerup", onUp, true);
      window.removeEventListener("scroll", hide);
    };
  }, []);

  if (!bubble) return null;
  return (
    <button
      type="button"
      // keep the selection alive while the button is pressed
      onPointerDown={(e) => e.preventDefault()}
      onClick={() => {
        openGrid({ question: `Tell me more about this, from his site: “${bubble.text}”` });
        window.getSelection()?.removeAllRanges();
        setBubble(null);
      }}
      style={{ left: bubble.x, top: bubble.y }}
      data-selection-ask={bubble.atCursor ? "cursor" : "selection"}
      className={
        "demo-in fixed z-[60] min-h-7 rounded-sm border border-accent bg-surface px-2.5 py-1 font-mono text-xs text-accent " +
        "hover:bg-accent hover:text-bg " +
        (bubble.atCursor ? "" : "-translate-x-1/2 ") +
        (bubble.below ? "" : "-translate-y-full")
      }
    >
      <span aria-hidden="true">? </span>Ask GRID about this
    </button>
  );
}
