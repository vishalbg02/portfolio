export type Spring = { x: number; y: number; vx: number; vy: number };
export type SpringConfig = { stiffness: number; damping: number };

export const RING_SPRING: SpringConfig = { stiffness: 420, damping: 34 };
export const DRAG_SPRING: SpringConfig = { stiffness: 160, damping: 18 };
export const SETTLE_DISTANCE = 0.1;
export const SETTLE_SPEED = 2;
const MAX_STEP_S = 1 / 30;

export const spring = (x: number, y: number): Spring => ({ x, y, vx: 0, vy: 0 });

export function stepSpring(s: Spring, tx: number, ty: number, dtMs: number, c: SpringConfig): boolean {
  let left = Math.max(0, dtMs) / 1000;
  while (left > 0) {
    const dt = Math.min(left, MAX_STEP_S);
    left -= dt;
    s.vx += (c.stiffness * (tx - s.x) - c.damping * s.vx) * dt;
    s.vy += (c.stiffness * (ty - s.y) - c.damping * s.vy) * dt;
    s.x += s.vx * dt;
    s.y += s.vy * dt;
  }
  const settled =
    Math.abs(tx - s.x) < SETTLE_DISTANCE &&
    Math.abs(ty - s.y) < SETTLE_DISTANCE &&
    Math.hypot(s.vx, s.vy) < SETTLE_SPEED;
  if (settled) {
    s.x = tx;
    s.y = ty;
    s.vx = 0;
    s.vy = 0;
  }
  return settled;
}

export const MAX_STRETCH = 0.35;
const STRETCH_PER_SPEED = 0.00022;

export function stretch(vx: number, vy: number): { angle: number; scale: number } {
  const speed = Math.hypot(vx, vy);
  if (speed < 1) return { angle: 0, scale: 1 };
  return {
    angle: (Math.atan2(vy, vx) * 180) / Math.PI,
    scale: 1 + Math.min(MAX_STRETCH, speed * STRETCH_PER_SPEED),
  };
}

export type Box = { left: number; top: number; width: number; height: number };

export const MAGNET_PULL = 0.18;
export const MAGNET_MAX = 6;

export function magnet(px: number, py: number, box: Box, pull = MAGNET_PULL, max = MAGNET_MAX) {
  const cx = box.left + box.width / 2;
  const cy = box.top + box.height / 2;
  const dx = (px - cx) * pull;
  const dy = (py - cy) * pull;
  const d = Math.hypot(dx, dy);
  const k = d > max ? max / d : 1;
  return { x: dx * k, y: dy * k, cx, cy };
}

export const RING_PAD = 6;
export const RING_SIZE = 32;

export const tooBig = (r: { width: number; height: number }, vw: number, vh: number) =>
  r.width * r.height > 0.2 * vw * vh || r.width > 0.6 * vw || r.height > 0.5 * vh;
