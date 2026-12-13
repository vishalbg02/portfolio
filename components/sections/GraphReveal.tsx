"use client";

import { useEffect, useRef, type MouseEvent, type ReactNode } from "react";
import { drawProgress } from "@/lib/content/history-draw";
import { motionAllowed } from "@/lib/prefs";

/**
 * Draws the career graph as it scrolls past, top to bottom, and keeps what has been drawn. The markup is
 * server-rendered in its final state, so with no JS, or reduced motion, or the graph already above the fold, nothing
 * is hidden. A tap on a role's lane opens that role's details.
 */
export function GraphReveal({ children }: { children: ReactNode }) {
  const ref = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const el = ref.current;
    if (!el || !motionAllowed()) return;
    const read = () => {
      const r = el.getBoundingClientRect();
      return drawProgress(r.top, r.height, window.innerHeight);
    };
    if (read() >= 1) return;
    let shown = 0;
    let frame = 0;
    const apply = () => {
      frame = 0;
      shown = Math.max(shown, read());
      if (shown >= 1) return finish();
      el.style.setProperty("--p", shown.toFixed(4));
    };
    const onScroll = () => {
      if (!frame) frame = requestAnimationFrame(apply);
    };
    const finish = () => {
      window.removeEventListener("scroll", onScroll);
      window.removeEventListener("resize", onScroll);
      if (frame) cancelAnimationFrame(frame);
      delete el.dataset.graph;
      el.style.removeProperty("--p");
    };
    el.dataset.graph = "scroll";
    apply();
    window.addEventListener("scroll", onScroll, { passive: true });
    window.addEventListener("resize", onScroll, { passive: true });
    return finish;
  }, []);

  const onClick = (e: MouseEvent<HTMLDivElement>) => {
    const gutter = (e.target as Element).closest(".git-gutter");
    const details = gutter?.closest(".git-row")?.querySelector("details");
    if (details) details.open = !details.open;
  };

  return (
    <div ref={ref} onClick={onClick} className="relative">
      {children}
    </div>
  );
}
