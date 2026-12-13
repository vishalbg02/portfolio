export function tiltFor(
  px: number,
  py: number,
  box: { left: number; top: number; width: number; height: number },
) {
  const clamp = (v: number) => Math.max(-1, Math.min(1, v));
  return {
    nx: clamp(((px - box.left) / box.width) * 2 - 1),
    ny: clamp(((py - box.top) / box.height) * 2 - 1),
  };
}
