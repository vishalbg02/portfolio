import { subscribePointer } from "@/lib/pointer/loop";
import type { SectionFx } from "./types";

/** How far either side of the graph's gutter the pointer still picks a lane, px. */
const MARGIN = 32;

/** The lane nearest to x, given the gutter's left edge and width and the number of lanes; null outside the gutter. */
export function laneAt(x: number, left: number, width: number, lanes: number): number | null {
  if (x < left - MARGIN || x > left + width + MARGIN) return null;
  const k = Math.floor(((x - left) / width) * lanes);
  return Math.min(lanes - 1, Math.max(0, k));
}

/**
 * Experience: the lane nearest the pointer lights up (its line and its commits, through an accent overlay's opacity:
 * styles/history.css). Lane positions are measured once and again on resize, never per frame.
 */
const experience: SectionFx = (root) => {
  const lanes = Number(getComputedStyle(root).getPropertyValue("--L")) || 1;
  let left = 0;
  let width = 0;
  const measure = () => {
    const g = root.querySelector(".git-gutter")?.getBoundingClientRect();
    left = (g?.left ?? 0) + window.scrollX;
    width = g?.width ?? 0;
  };
  measure();
  const set = (k: number | null) => {
    const v = k === null ? undefined : String(k);
    if (root.dataset.hot !== v) {
      if (v === undefined) delete root.dataset.hot;
      else root.dataset.hot = v;
    }
  };
  const unsub = subscribePointer((s) => {
    if (s.type !== "mouse" || !width || !s.target || !root.contains(s.target)) return set(null);
    set(laneAt(s.x + window.scrollX, left, width, lanes));
  });
  window.addEventListener("resize", measure, { passive: true });
  return () => {
    unsub();
    window.removeEventListener("resize", measure);
    set(null);
  };
};
export default experience;
