import { subscribePointer } from "@/lib/pointer/loop";
import type { SectionFx } from "./types";

/** Cells within this Chebyshev distance of the pointer's cell step up a level: at most 7 × 7 = 49. */
export const RADIUS = 3;
/** Each ring lights this long after the one inside it, ms. */
const RING_MS = 40;
const NS = "http://www.w3.org/2000/svg";
const FILL = ["fill-grid-0", "fill-grid-1", "fill-grid-2", "fill-grid-3", "fill-grid-4"];

type Cells = { pitch: number; size: number; r: number; x0: number; y0: number; level: Map<string, number> };

/** Reads the calendar's five level paths (components/sections/ContributionCalendar.tsx) back into cells. */
export function readCells(paths: { level: number; d: string }[]): Cells | null {
  const level = new Map<string, number>();
  const xs: number[] = [];
  let r = 0;
  let size = 0;
  for (const p of paths) {
    if (!r) r = Number(/a([\d.]+)/.exec(p.d)?.[1] ?? 0);
    if (!size) size = Number(/h([\d.]+)/.exec(p.d)?.[1] ?? 0) + 2 * r;
    for (const m of p.d.matchAll(/M([\d.]+) ([\d.]+)h/g)) {
      const x = Number(m[1]) - r;
      const y = Number(m[2]);
      level.set(`${x},${y}`, p.level);
      xs.push(x);
    }
  }
  if (!level.size) return null;
  const sorted = [...new Set(xs)].sort((a, b) => a - b);
  const pitch = sorted.length > 1 ? sorted[1]! - sorted[0]! : size;
  let y0 = Infinity;
  for (const k of level.keys()) y0 = Math.min(y0, Number(k.split(",")[1]));
  return { pitch, size, r, x0: sorted[0]!, y0, level };
}

/** The cells around (col, row) within RADIUS that exist, each with its ring (Chebyshev distance). */
export function ring(cells: Cells, col: number, row: number) {
  const out: { x: number; y: number; level: number; ring: number }[] = [];
  for (let dr = -RADIUS; dr <= RADIUS; dr++)
    for (let dc = -RADIUS; dc <= RADIUS; dc++) {
      const x = cells.x0 + (col + dc) * cells.pitch;
      const y = cells.y0 + (row + dr) * cells.pitch;
      const level = cells.level.get(`${x},${y}`);
      if (level !== undefined) out.push({ x, y, level, ring: Math.max(Math.abs(dc), Math.abs(dr)) });
    }
  return out;
}

/**
 * Activity (the 2D calendar): the cells around the pointer step up one level in a ripple from its cell outward,
 * drawn as at most 49 squares over the calendar (a fill swap: paint only), and gone when the pointer leaves.
 */
const activity: SectionFx = (root) => {
  let svg: SVGSVGElement | null = null;
  let cells: Cells | null = null;
  let layer: SVGGElement | null = null;
  const pool: SVGRectElement[] = [];
  let at = "";
  let t0 = 0;
  let raf = 0;
  let todo: ReturnType<typeof ring> = [];

  const clear = () => {
    at = "";
    cancelAnimationFrame(raf);
    raf = 0;
    for (const r of pool) r.setAttribute("visibility", "hidden");
  };
  const paint = () => {
    raf = 0;
    const age = performance.now() - t0;
    todo.forEach((c, i) => {
      const rect = pool[i]!;
      const on = age >= c.ring * RING_MS;
      rect.setAttribute("visibility", on ? "visible" : "hidden");
    });
    if (age < RADIUS * RING_MS) raf = requestAnimationFrame(paint);
  };
  const setup = (s: SVGSVGElement) => {
    layer?.remove();
    pool.length = 0;
    svg = s;
    cells = readCells(
      [...s.querySelectorAll<SVGPathElement>("path[data-level]")].map((p) => ({
        level: Number(p.dataset.level),
        d: p.getAttribute("d") ?? "",
      })),
    );
    layer = document.createElementNS(NS, "g");
    layer.setAttribute("aria-hidden", "true");
    layer.setAttribute("pointer-events", "none");
    layer.dataset.fx = "ripple";
    for (let i = 0; i < (2 * RADIUS + 1) ** 2; i++) {
      const r = document.createElementNS(NS, "rect");
      r.setAttribute("visibility", "hidden");
      if (cells) {
        r.setAttribute("width", String(cells.size));
        r.setAttribute("height", String(cells.size));
        r.setAttribute("rx", String(cells.r));
      }
      pool.push(r);
      layer.appendChild(r);
    }
    // under the pins and labels drawn after the level paths
    const last = [...s.querySelectorAll("path[data-level]")].pop();
    last?.after(layer);
  };

  const unsub = subscribePointer((s) => {
    const cal = root.querySelector<SVGSVGElement>('[data-testid="contribution-calendar"]');
    if (!cal) return clear();
    if (cal !== svg || !layer?.isConnected) setup(cal);
    const m = cal.getScreenCTM();
    if (!cells || !m || s.type !== "mouse" || !s.target || !cal.contains(s.target)) return clear();
    const pt = new DOMPoint(s.x, s.y).matrixTransform(m.inverse());
    const col = Math.floor((pt.x - cells.x0) / cells.pitch);
    const row = Math.floor((pt.y - cells.y0) / cells.pitch);
    const key = `${col},${row}`;
    if (key === at) return;
    if (!cells.level.has(`${cells.x0 + col * cells.pitch},${cells.y0 + row * cells.pitch}`)) return clear();
    at = key;
    todo = ring(cells, col, row);
    todo.forEach((c, i) => {
      const r = pool[i]!;
      r.setAttribute("x", String(c.x));
      r.setAttribute("y", String(c.y));
      r.setAttribute("class", FILL[Math.min(4, c.level + 1)]!);
    });
    for (let i = todo.length; i < pool.length; i++) pool[i]!.setAttribute("visibility", "hidden");
    t0 = performance.now();
    if (!raf) raf = requestAnimationFrame(paint);
  });
  return () => {
    unsub();
    clear();
    layer?.remove();
  };
};
export default activity;
