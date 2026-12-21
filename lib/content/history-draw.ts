export const DRAW_LINE = 0.85;

export function drawProgress(top: number, height: number, viewport: number): number {
  if (height <= 0) return 1;
  return Math.min(1, Math.max(0, (viewport * DRAW_LINE - top) / height));
}

export function nearestIndex(ys: readonly number[], y: number): number {
  let best = -1;
  let gap = Infinity;
  ys.forEach((v, i) => {
    const d = Math.abs(v - y);
    if (d < gap) {
      gap = d;
      best = i;
    }
  });
  return best;
}
