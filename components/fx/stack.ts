import { subscribePointer } from "@/lib/pointer/loop";
import type { SectionFx } from "./types";

/** Wires this close to the pointer bend toward it, px. */
const REACH = 60;
/** At most this much bend, px. */
export const MAX_BEND = 12;

type Wire = [number, number, number, number, number, number, number, number];
const NUM = String.raw`(-?[\d.]+)`;
const CURVE = new RegExp(String.raw`^M${NUM} ${NUM}C${NUM} ${NUM} ${NUM} ${NUM} ${NUM} ${NUM}$`);

export function parseWire(d: string): Wire | null {
  const m = CURVE.exec(d.trim());
  return m ? (m.slice(1).map(Number) as Wire) : null;
}
const fmt = (w: Wire) => `M${w[0]} ${w[1]}C${w[2]} ${w[3]} ${w[4]} ${w[5]} ${w[6]} ${w[7]}`;
const r1 = (n: number) => Math.round(n * 10) / 10;

/** A point on the cubic at t. */
function at(w: Wire, t: number): [number, number] {
  const u = 1 - t;
  const a = u * u * u;
  const b = 3 * u * u * t;
  const c = 3 * u * t * t;
  const d = t * t * t;
  return [a * w[0] + b * w[2] + c * w[4] + d * w[6], a * w[1] + b * w[3] + c * w[5] + d * w[7]];
}

/**
 * A wire bent toward the pointer (px, py): both control points pull up to MAX_BEND toward it, the nearer the wire the
 * more. Null when the wire is out of reach. `taut` straightens it instead (the hovered skill's own wires).
 */
export function bend(w: Wire, px: number, py: number, taut = false): Wire | null {
  if (taut) {
    const dx = (w[6] - w[0]) / 3;
    const dy = (w[7] - w[1]) / 3;
    return [w[0], w[1], r1(w[0] + dx), r1(w[1] + dy), r1(w[0] + 2 * dx), r1(w[1] + 2 * dy), w[6], w[7]];
  }
  let best = Infinity;
  let near: [number, number] = [w[0], w[1]];
  for (let i = 0; i <= 8; i++) {
    const p = at(w, i / 8);
    const d = Math.hypot(px - p[0], py - p[1]);
    if (d < best) {
      best = d;
      near = p;
    }
  }
  if (best >= REACH || best === 0) return null;
  const pull = MAX_BEND * (1 - best / REACH);
  const ux = ((px - near[0]) / best) * pull;
  const uy = ((py - near[1]) / best) * pull;
  return [w[0], w[1], r1(w[2] + ux), r1(w[3] + uy), r1(w[4] + ux), r1(w[5] + uy), w[6], w[7]];
}

/**
 * Stack: the faint wires near the pointer pull toward it, and the hovered skill's lit wires go taut. Only each path's
 * `d` changes (paint, no layout); a wire goes back to the shape React drew once the pointer moves on.
 */
const stack: SectionFx = (root) => {
  // what React drew (`d`) and what this effect last wrote over it
  const drawn = new Map<SVGPathElement, { d: string; set: string }>();
  const restore = () => {
    for (const [p, v] of drawn) if (p.getAttribute("d") === v.set) p.setAttribute("d", v.d);
    drawn.clear();
  };
  const unsub = subscribePointer((s) => {
    const svg = root.querySelector<SVGSVGElement>('[data-testid="stack-lines"]');
    const m = svg?.getScreenCTM();
    if (!svg || !m || s.type !== "mouse") return restore();
    const pt = new DOMPoint(s.x, s.y).matrixTransform(m.inverse());
    const box = svg.viewBox.baseVal;
    if (pt.x < -REACH || pt.y < -REACH || pt.x > box.width + REACH || pt.y > box.height + REACH)
      return restore();
    const seen = new Set<SVGPathElement>();
    for (const p of svg.querySelectorAll<SVGPathElement>("path")) {
      const now = p.getAttribute("d") ?? "";
      const known = drawn.get(p);
      // React redrew it (a resize, a new hover): that is the shape to bend from now on
      const base = known && now === known.set ? known.d : now;
      const w = parseWire(base);
      if (!w) continue;
      const next = bend(w, pt.x, pt.y, p.classList.contains("stack-wire"));
      if (!next) continue;
      const d = fmt(next);
      if (d !== now) p.setAttribute("d", d);
      drawn.set(p, { d: base, set: d });
      seen.add(p);
    }
    for (const [p, v] of drawn)
      if (!seen.has(p)) {
        if (p.getAttribute("d") === v.set) p.setAttribute("d", v.d);
        drawn.delete(p);
      }
  });
  return () => {
    unsub();
    restore();
  };
};
export default stack;
