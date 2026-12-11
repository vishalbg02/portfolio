/**
 * Draws a pixel portrait on a canvas (docs/PORTRAIT.md). No React here: the hero's whoami card, the GRID brief and
 * the intro engine all draw with these functions.
 *
 * Squares sit on whole device pixels, so they stay crisp at any zoom: the grid picks the largest integer pitch that
 * fits its box, and leaves a 1 px gap between squares once a square is at least 2 device px wide. Each level is one
 * path and one fill per frame, whatever the grid size.
 */
import type { PixelGrid } from "./grid";

export type Fit = {
  /** Device pixels from one square to the next. */
  pitch: number;
  /** Device pixels of a square (pitch minus the gap). */
  cell: number;
  /** The drawing's size in device pixels. */
  width: number;
  height: number;
  dpr: number;
};

/** The largest crisp layout of `cols × rows` squares inside a `boxW × boxH` CSS-pixel box. */
export function fitGrid(cols: number, rows: number, boxW: number, boxH: number, dpr: number): Fit {
  const pitch = Math.max(1, Math.floor(Math.min((boxW * dpr) / cols, (boxH * dpr) / rows)));
  const gap = pitch >= 3 ? 1 : 0;
  return { pitch, cell: pitch - gap, width: cols * pitch - gap, height: rows * pitch - gap, dpr };
}

/** The five level colours from the design tokens (--grid-0…4), read once from the page. */
export function levelColors(el: Element = document.documentElement): string[] {
  const style = getComputedStyle(el);
  return [0, 1, 2, 3, 4].map((l) => style.getPropertyValue(`--grid-${l}`).trim() || "#161b22");
}

export type DrawOptions = {
  /** How much of each square is showing, 0–1 (a flip squashes it vertically). Default: all of it. */
  shown?: (i: number) => number;
  /** A picture drawn under the squares, filling the grid (the real photo during the reveal). */
  under?: CanvasImageSource | null;
  /** The page colour between squares when nothing is under them. */
  background?: string;
  /** The pointer, in CSS px from the canvas's top-left: each square leans up to 1 px toward it (the hero effect). */
  lean?: { x: number; y: number } | null;
};

/** The hero's section effect asks the portrait to lean toward the pointer with this event (detail: client x/y, or null). */
export const LEAN_EVENT = "portrait:lean";
/** How far from a square the pointer still pulls it, CSS px. */
export const LEAN_REACH = 120;

/**
 * How far a square at (cx, cy) leans toward the pointer at (px, py), CSS px: at most 1 px, less the farther away the
 * pointer is, nothing past LEAN_REACH.
 */
export function leanFor(
  cx: number,
  cy: number,
  px: number,
  py: number,
  reach = LEAN_REACH,
): [number, number] {
  const dx = px - cx;
  const dy = py - cy;
  const d = Math.hypot(dx, dy);
  if (d === 0 || d >= reach) return [0, 0];
  const k = 1 - d / reach;
  return [(dx / d) * k, (dy / d) * k];
}

export function drawGrid(
  ctx: CanvasRenderingContext2D,
  grid: PixelGrid,
  fit: Fit,
  colors: readonly string[],
  { shown, under, background, lean }: DrawOptions = {},
) {
  ctx.clearRect(0, 0, fit.width, fit.height);
  if (under) ctx.drawImage(under, 0, 0, fit.width, fit.height);
  else if (background) {
    ctx.fillStyle = background;
    ctx.fillRect(0, 0, fit.width, fit.height);
  }
  for (let level = 0; level <= 4; level++) {
    ctx.beginPath();
    let any = false;
    for (let i = 0; i < grid.cells.length; i++) {
      if (grid.cells[i] !== level) continue;
      const k = shown ? shown(i) : 1;
      if (k <= 0) continue;
      const c = i % grid.cols;
      const r = (i - c) / grid.cols;
      const h = Math.max(1, Math.round(fit.cell * Math.min(1, k)));
      let x = c * fit.pitch;
      let y = r * fit.pitch + Math.floor((fit.cell - h) / 2);
      if (lean) {
        // whole device pixels, so the squares stay crisp as they lean
        const [lx, ly] = leanFor((x + fit.cell / 2) / fit.dpr, (y + fit.cell / 2) / fit.dpr, lean.x, lean.y);
        x += Math.round(lx * fit.dpr);
        y += Math.round(ly * fit.dpr);
      }
      ctx.rect(x, y, fit.cell, h);
      any = true;
    }
    if (any) {
      ctx.fillStyle = colors[level]!;
      ctx.fill();
    }
  }
}

/**
 * When each square flips during a reveal, 0 (first) to 1 (last): rings outward from the middle of the face, with a
 * fixed scatter so the edge of the reveal is pixelly rather than a perfect square wave.
 */
export function revealOrder(grid: PixelGrid): Float32Array {
  const out = new Float32Array(grid.cells.length);
  const cx = (grid.cols - 1) / 2;
  const cy = (grid.rows - 1) * 0.4; // the face sits in the upper part of a head-and-shoulders crop
  let max = 0;
  for (let i = 0; i < out.length; i++) {
    const c = i % grid.cols;
    const r = (i - c) / grid.cols;
    const ring = Math.max(Math.abs(c - cx), Math.abs(r - cy));
    out[i] = ring + ((i * 7 + ((i * 13) % 5)) % 4) * 0.6;
    max = Math.max(max, out[i]!);
  }
  for (let i = 0; i < out.length; i++) out[i] = out[i]! / (max || 1);
  return out;
}

/** The reveal's length, and how long one square takes to flip, in ms. Squares step, never fade (DESIGN-V4). */
export const REVEAL_MS = 560;
export const FLIP_MS = 160;
const FLIP_STEPS = 4;

/**
 * How much of a square is showing `t` ms into a reveal (0 = just started, REVEAL_MS = the photo is fully showing),
 * given the square's order 0–1. Stepped: a square snaps through 4 heights, like the rest of the system's squares.
 * Covering the photo again is the same clock run backwards, so it closes from the edges in.
 */
export function flipShown(order: number, t: number): number {
  const start = order * (REVEAL_MS - FLIP_MS);
  const p = Math.min(1, Math.max(0, (t - start) / FLIP_MS));
  return 1 - Math.floor(p * FLIP_STEPS) / FLIP_STEPS;
}
