/**
 * Vishal's pixel portrait as contribution levels (docs/PORTRAIT.md). The grids are made once, locally, by
 * scripts/portrait.mts from his photo and committed as generated/portrait.json, run-length encoded. This module is
 * what the browser needs to read them back: no Zod, no Node, so the intro engine and the canvas can share it.
 */

/** A contribution level: 0 is an empty square (background), 1–4 are the four greens, darkest to brightest. */
export type Level = 0 | 1 | 2 | 3 | 4;

/** The sizes the site draws: 20 (Contact avatar, head only), 36 (intro on phones, GRID brief), 64 (hero, intro). */
export const PORTRAIT_SIZES = [20, 36, 64] as const;
export type PortraitSize = (typeof PORTRAIT_SIZES)[number];

/** How a grid is stored: `rle` is `[count, level, count, level, …]`, row by row from the top left. */
export type EncodedGrid = { cols: number; rows: number; rle: number[] };
export type PixelGrid = { cols: number; rows: number; cells: Uint8Array };

/** `[0, 0, 0, 3, 3]` → `[3, 0, 2, 3]`. */
export function encodeRle(cells: ArrayLike<number>): number[] {
  const out: number[] = [];
  for (let i = 0; i < cells.length;) {
    const level = cells[i]!;
    let n = 1;
    while (i + n < cells.length && cells[i + n] === level) n++;
    out.push(n, level);
    i += n;
  }
  return out;
}

/** The reverse of `encodeRle`. Throws if the runs do not add up to exactly `length` cells or a level is out of range. */
export function decodeRle(rle: readonly number[], length: number): Uint8Array {
  if (rle.length % 2 !== 0) throw new Error("RLE must be count/level pairs");
  const cells = new Uint8Array(length);
  let at = 0;
  for (let i = 0; i < rle.length; i += 2) {
    const n = rle[i]!;
    const level = rle[i + 1]!;
    if (!Number.isInteger(n) || n < 1) throw new Error(`bad run length ${n}`);
    if (!Number.isInteger(level) || level < 0 || level > 4) throw new Error(`bad level ${level}`);
    if (at + n > length) throw new Error("RLE runs past the end of the grid");
    cells.fill(level, at, at + n);
    at += n;
  }
  if (at !== length) throw new Error(`RLE covers ${at} of ${length} cells`);
  return cells;
}

export function decodeGrid(grid: EncodedGrid): PixelGrid {
  return { cols: grid.cols, rows: grid.rows, cells: decodeRle(grid.rle, grid.cols * grid.rows) };
}

/** The level at column `c`, row `r` (0 outside the grid). */
export function levelAt(grid: PixelGrid, c: number, r: number): Level {
  if (c < 0 || r < 0 || c >= grid.cols || r >= grid.rows) return 0;
  return grid.cells[r * grid.cols + c] as Level;
}
