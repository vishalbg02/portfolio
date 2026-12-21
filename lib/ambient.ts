export const OPEN_AMBIENT_EVENT = "app:ambient-open";
export const openAmbient = () => window.dispatchEvent(new CustomEvent(OPEN_AMBIENT_EVENT));

export const AMBIENT_COLS = 26;
export const AMBIENT_ROWS = 15;

export function field(x: number, y: number, t: number): number {
  const a = Math.sin(x * 0.42 + t * 0.21) + Math.sin(y * 0.57 - t * 0.17);
  const b = Math.sin((x + y) * 0.23 + t * 0.11) + Math.cos(Math.hypot(x - 13, y - 7) * 0.35 - t * 0.27);
  return (a + b + 4) / 8;
}

export const level = (v: number) => (v < 0.42 ? 0 : v < 0.56 ? 1 : v < 0.68 ? 2 : v < 0.8 ? 3 : 4);
