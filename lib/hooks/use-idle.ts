"use client";

import { useEffect, useState } from "react";

type IdleWindow = Window & {
  requestIdleCallback?: (cb: () => void, opts?: { timeout: number }) => number;
  cancelIdleCallback?: (id: number) => void;
};

/**
 * True once the browser has been idle (or after `timeout` ms at the latest), so a decorative island mounts after the
 * server-rendered text (the LCP element) has painted, never competing with it. Without requestIdleCallback
 * (Safari) it waits `fallback` ms.
 */
export function useIdle(timeout = 2000, fallback = 1200): boolean {
  const [idle, setIdle] = useState(false);
  useEffect(() => {
    const w = window as IdleWindow;
    if (w.requestIdleCallback && w.cancelIdleCallback) {
      const id = w.requestIdleCallback(() => setIdle(true), { timeout });
      return () => w.cancelIdleCallback?.(id);
    }
    const id = window.setTimeout(() => setIdle(true), fallback);
    return () => window.clearTimeout(id);
  }, [timeout, fallback]);
  return idle;
}
