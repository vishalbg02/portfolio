"use client";

import { useEffect, useRef, useState } from "react";

const WARM_EVENTS = ["scroll", "pointermove", "touchstart", "keydown"] as const;

export function useNear<T extends Element>(rootMargin = "900px 0px", warm?: () => Promise<unknown>) {
  const ref = useRef<T>(null);
  const [near, setNear] = useState(false);

  useEffect(() => {
    if (!warm || near) return;
    let done = false;
    const go = () => {
      if (done) return;
      done = true;
      off();
      const run = () => void warm().catch(() => {});
      if (typeof window.requestIdleCallback === "function")
        window.requestIdleCallback(run, { timeout: 1500 });
      else setTimeout(run, 300);
    };
    const off = () => WARM_EVENTS.forEach((e) => window.removeEventListener(e, go, { capture: true }));
    WARM_EVENTS.forEach((e) => window.addEventListener(e, go, { capture: true, passive: true, once: true }));
    return off;
  }, [warm, near]);

  useEffect(() => {
    const el = ref.current;
    if (!el || near) return;
    if (typeof IntersectionObserver === "undefined") {
      const t = window.setTimeout(() => setNear(true), 0);
      return () => window.clearTimeout(t);
    }
    const io = new IntersectionObserver(
      ([entry]) => {
        if (entry?.isIntersecting) {
          setNear(true);
          io.disconnect();
        }
      },
      { rootMargin },
    );
    io.observe(el);
    return () => io.disconnect();
  }, [near, rootMargin]);
  return [ref, near] as const;
}
