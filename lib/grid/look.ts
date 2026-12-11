/** How far (in face units; a square is 5) GRID's eyes move toward a point. */
export const REACH = 1.4;

/**
 * Where a face's eyes should sit to look at (x, y): an offset of at most REACH face units toward the point, smaller
 * when the point is close to the face (so the eyes don't cross-swing over it). `r` is the face's on-screen rect.
 */
export function eyeOffset(
  r: { left: number; top: number; width: number; height: number },
  x: number,
  y: number,
): { ex: number; ey: number } {
  const dx = x - (r.left + r.width / 2);
  const dy = y - (r.top + r.height / 2);
  const d = Math.hypot(dx, dy) || 1;
  const k = Math.min(1, d / 260);
  return { ex: (dx / d) * REACH * k, ey: (dy / d) * REACH * k };
}

/** Points each face's eyes at (x, y) through --ex / --ey (styles/grid.css moves the eye row). */
export function lookAt(faces: Iterable<SVGElement | HTMLElement>, x: number, y: number) {
  for (const f of faces) {
    const r = f.getBoundingClientRect();
    if (!r.width) continue;
    const { ex, ey } = eyeOffset(r, x, y);
    f.style.setProperty("--ex", `${ex.toFixed(2)}px`);
    f.style.setProperty("--ey", `${ey.toFixed(2)}px`);
  }
}

export function restEyes(faces: Iterable<SVGElement | HTMLElement>) {
  for (const f of faces) {
    f.style.removeProperty("--ex");
    f.style.removeProperty("--ey");
  }
}
