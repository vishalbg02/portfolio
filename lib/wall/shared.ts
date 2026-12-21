export const WALL_W = 32;
export const WALL_H = 20;
export const WALL_CELLS = WALL_W * WALL_H;
export const PER_VISITOR_SEC = 120;
export const GLOBAL_PER_HOUR = 600;

export const WALL_COLORS = ["", "#e3e9ef", "#8b949e", "#3b424b", "#45ad5c", "#26683a"] as const;
export const COLOR_NAMES = ["Clear", "Chalk", "Stone", "Slate", "Leaf", "Moss"] as const;

export type WallState =
  | { enabled: false; reason: "not_configured" | "off" }
  | { enabled: true; frozen: boolean; cells: string; w: number; h: number };

export type Placement = { x: number; y: number; c: number };

export function validPlacement(v: unknown): v is Placement {
  const p = v as Placement;
  return (
    !!p &&
    Number.isInteger(p.x) &&
    Number.isInteger(p.y) &&
    Number.isInteger(p.c) &&
    p.x >= 0 &&
    p.x < WALL_W &&
    p.y >= 0 &&
    p.y < WALL_H &&
    p.c >= 0 &&
    p.c < WALL_COLORS.length &&
    Object.keys(p).length === 3
  );
}

export function normalizeCells(raw: string | null | undefined): string {
  const clean = (raw ?? "").replace(/[^0-5]/g, "0").slice(0, WALL_CELLS);
  return clean.padEnd(WALL_CELLS, "0");
}

export const cellAt = (cells: string, x: number, y: number) => Number(cells[y * WALL_W + x] ?? "0");

export function place(cells: string, p: Placement): string {
  const i = p.y * WALL_W + p.x;
  return cells.slice(0, i) + String(p.c) + cells.slice(i + 1);
}
