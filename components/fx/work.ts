import { subscribePointer } from "@/lib/pointer/loop";
import type { SectionFx } from "./types";

/** At most this much tilt, degrees. */
export const MAX_TILT = 4;

/** The tilt for a pointer at (x, y), each from -0.5 to 0.5 across the frame. */
export function tiltFor(x: number, y: number): string {
  const rx = -y * 2 * MAX_TILT * 0.75;
  const ry = x * 2 * MAX_TILT;
  return `perspective(1200px) rotateX(${rx.toFixed(2)}deg) rotateY(${ry.toFixed(2)}deg)`;
}

/**
 * Work: the project frame under the pointer tilts toward it, at most 4°. At rest it has no transform at all, so
 * captures stay pixel-sharp, and a frame showing the live site does not tilt.
 */
const work: SectionFx = (root) => {
  let frame: HTMLElement | null = null;
  const rest = (el: HTMLElement) => {
    el.style.transform = "";
  };
  const unsub = subscribePointer((s) => {
    const host = s.type === "mouse" ? s.target?.closest<HTMLElement>(".frame-wrap, .scene-hero") : null;
    const live = host?.querySelector("[data-live-slot]:not([hidden])");
    const next =
      host && root.contains(host) && !live ? host.querySelector<HTMLElement>("[data-frame]") : null;
    if (frame && frame !== next) rest(frame);
    frame = next ?? null;
    if (!frame || !host) return;
    const r = host.getBoundingClientRect();
    frame.style.transition = "transform 200ms var(--ease-out, ease-out)";
    frame.style.transform = tiltFor((s.x - r.left) / r.width - 0.5, (s.y - r.top) / r.height - 0.5);
  });
  return () => {
    unsub();
    if (frame) rest(frame);
  };
};
export default work;
