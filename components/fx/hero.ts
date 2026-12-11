import { LEAN_EVENT, LEAN_REACH } from "@/lib/portrait/canvas";
import { subscribePointer } from "@/lib/pointer/loop";
import type { SectionFx } from "./types";

/** Hero: the whoami portrait's squares lean up to 1 px toward the pointer (PixelPortrait draws it). */
const hero: SectionFx = (root) => {
  let near = false;
  const send = (detail: { x: number; y: number } | null) =>
    root.querySelector("canvas")?.dispatchEvent(new CustomEvent(LEAN_EVENT, { detail }));
  const unsub = subscribePointer((s) => {
    const canvas = root.querySelector("canvas");
    if (!canvas) return; // the portrait draws once the page is idle
    const r = canvas.getBoundingClientRect();
    const inside =
      s.type === "mouse" &&
      s.x > r.left - LEAN_REACH &&
      s.x < r.right + LEAN_REACH &&
      s.y > r.top - LEAN_REACH &&
      s.y < r.bottom + LEAN_REACH;
    if (inside) {
      near = true;
      send({ x: s.x, y: s.y });
    } else if (near) {
      near = false;
      send(null);
    }
  });
  return () => {
    unsub();
    if (near) send(null);
  };
};
export default hero;
