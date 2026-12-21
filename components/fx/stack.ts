import { requestTick, subscribePointer } from "@/lib/pointer/loop";
import type { SectionFx } from "./types";

export const REACH = 150;
export const MAX_PULL = 10;
const EASE = 0.18;
const REST = 0.05;

type Pt = { x: number; y: number };

export function magnetOffset(node: Pt, pointer: Pt | null): Pt {
  if (!pointer) return { x: 0, y: 0 };
  const dx = pointer.x - node.x;
  const dy = pointer.y - node.y;
  const d = Math.hypot(dx, dy);
  if (d >= REACH || d < 0.5) return { x: 0, y: 0 };
  const pull = (1 - d / REACH) ** 2 * MAX_PULL;
  return { x: (dx / d) * pull, y: (dy / d) * pull };
}

type Node = { el: HTMLElement; base: Pt; off: Pt };

/**
 * Stack: the constellation's nodes within reach of the pointer drift toward it like a magnet and settle back when it
 * leaves, and their lines follow. Positions are measured when the constellation appears or resizes, never per frame;
 * each frame only writes `translate` on the nodes and the ends of their lines.
 */
const stack: SectionFx = (root) => {
  let host: HTMLElement | null = null;
  let origin: Pt = { x: 0, y: 0 };
  let nodes = new Map<string, Node>();
  let pointer: Pt | null = null;
  let ticking = false;
  const ro = new ResizeObserver(() => measure());

  function measure() {
    for (const n of nodes.values()) n.el.style.translate = "";
    const box = host?.getBoundingClientRect();
    origin = box ? { x: box.left + window.scrollX, y: box.top + window.scrollY } : { x: 0, y: 0 };
    nodes = new Map(
      [...(host?.querySelectorAll<HTMLElement>("[data-cnode]") ?? [])].map((el) => [
        el.dataset.cnode!,
        {
          el,
          base: { x: el.offsetLeft + el.offsetWidth / 2, y: el.offsetTop + el.offsetHeight / 2 },
          off: { x: 0, y: 0 },
        },
      ]),
    );
  }

  const attach = () => {
    const now = root.querySelector<HTMLElement>("[data-constellation]");
    if (now === host && (!now || nodes.size)) return;
    if (host) ro.unobserve(host);
    host = now;
    if (host) ro.observe(host);
    measure();
  };

  const paint = () => {
    let moving = false;
    for (const n of nodes.values()) {
      const target = magnetOffset(n.base, pointer);
      n.off.x += (target.x - n.off.x) * EASE;
      n.off.y += (target.y - n.off.y) * EASE;
      if (Math.abs(target.x - n.off.x) > REST || Math.abs(target.y - n.off.y) > REST) moving = true;
      const settled = !pointer && Math.abs(n.off.x) < REST && Math.abs(n.off.y) < REST;
      if (settled) n.off = { x: 0, y: 0 };
      n.el.style.translate = settled ? "" : `${n.off.x.toFixed(2)}px ${n.off.y.toFixed(2)}px`;
    }
    host?.querySelectorAll<SVGLineElement>("line[data-from]").forEach((line) => {
      const a = nodes.get(line.dataset.from!);
      const b = nodes.get(line.dataset.to!);
      if (!a || !b) return;
      line.setAttribute("x1", (a.base.x + a.off.x).toFixed(1));
      line.setAttribute("y1", (a.base.y + a.off.y).toFixed(1));
      line.setAttribute("x2", (b.base.x + b.off.x).toFixed(1));
      line.setAttribute("y2", (b.base.y + b.off.y).toFixed(1));
    });
    ticking = moving;
    return moving;
  };

  const kick = () => {
    if (ticking) return;
    ticking = true;
    requestTick(paint);
  };

  const unsub = subscribePointer((s) => {
    const inside = s.type === "mouse" && s.target !== null && root.contains(s.target);
    if (inside) attach();
    const next =
      inside && host ? { x: s.x + window.scrollX - origin.x, y: s.y + window.scrollY - origin.y } : null;
    if (!next && !pointer) return;
    pointer = next;
    kick();
  });
  const onResize = () => measure();
  window.addEventListener("resize", onResize, { passive: true });

  return () => {
    unsub();
    ro.disconnect();
    window.removeEventListener("resize", onResize);
    pointer = null;
    for (const n of nodes.values()) n.off = { x: 0, y: 0 };
    paint();
    nodes = new Map();
    host = null;
  };
};
export default stack;
