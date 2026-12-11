/**
 * The pure half of the portrait pipeline (docs/PORTRAIT.md): turn a photo's raw pixels into a mask, a crop, contribution
 * level grids and ASCII. scripts/portrait.mts does the file work and the blurs with sharp; everything here takes plain
 * arrays, so it is unit-tested with small synthetic images.
 *
 * Why these steps (each was checked on the real photo, 8 Oct 2026):
 * - The background is flood-filled from the top, left and right edges only. A plain "near white = background" cut
 *   also deletes the white shirt, which meets the photo's bottom edge.
 * - A 2nd–98th percentile stretch alone leaves the face flat (all levels 2–3, no eyes). Ranking the face's tones
 *   (histogram equalisation) and darkening small dark features (a difference of blurs) makes brows, eyes and mouth read.
 * - The foreground uses levels 1–4 and the background 0, so dark hair and the navy blazer still read against the grid.
 */
import type { Level } from "./grid";

export type Box = { x: number; y: number; w: number; h: number };

/** Raw RGB, 3 bytes per pixel, row by row. */
export type RgbImage = { data: Uint8Array; width: number; height: number };

/** One channel per pixel (luminance, a blur of it, or a 0/1 mask). */
export type Plane = { data: Uint8Array; width: number; height: number };

const WHITE = [255, 255, 255] as const;
const dist = (d: Uint8Array, i: number, r: number, g: number, b: number) => {
  const dr = d[i]! - r;
  const dg = d[i + 1]! - g;
  const db = d[i + 2]! - b;
  return Math.sqrt(dr * dr + dg * dg + db * db);
};

export type SegmentOptions = {
  /** How far from white a pixel may be and still be background (RGB distance). Default 38. */
  tol?: number;
  /** How far apart two neighbouring background pixels may be. Small, so the fill stops at soft edges. Default 14. */
  step?: number;
};

/**
 * Background mask by flood fill from the top, left and right borders (never the bottom: the shirt touches it).
 * Returns 1 for the person, 0 for the background.
 */
export function segment(img: RgbImage, { tol = 38, step = 14 }: SegmentOptions = {}): Uint8Array {
  const { data, width: w, height: h } = img;
  const bg = new Uint8Array(w * h);
  const queue = new Int32Array(w * h);
  let head = 0;
  let tail = 0;
  const seed = (x: number, y: number) => {
    const p = y * w + x;
    if (bg[p] || dist(data, p * 3, ...WHITE) >= tol) return;
    bg[p] = 1;
    queue[tail++] = p;
  };
  for (let x = 0; x < w; x++) seed(x, 0);
  for (let y = 0; y < h; y++) {
    seed(0, y);
    seed(w - 1, y);
  }
  const reach = tol * 1.6; // a background that drifts slowly away from white (shadow) is still background
  while (head < tail) {
    const p = queue[head++]!;
    const x = p % w;
    const y = (p - x) / w;
    const r = data[p * 3]!;
    const g = data[p * 3 + 1]!;
    const b = data[p * 3 + 2]!;
    for (const q of [
      x > 0 ? p - 1 : -1,
      x < w - 1 ? p + 1 : -1,
      y > 0 ? p - w : -1,
      y < h - 1 ? p + w : -1,
    ]) {
      if (q < 0 || bg[q]) continue;
      if (dist(data, q * 3, r, g, b) < step && dist(data, q * 3, ...WHITE) < reach) {
        bg[q] = 1;
        queue[tail++] = q;
      }
    }
  }
  const fg = new Uint8Array(w * h);
  for (let i = 0; i < fg.length; i++) fg[i] = bg[i] ? 0 : 1;
  return fg;
}

/** Square max (dilate) or min (erode) filter of radius `r`, separable, on a 0/1 mask. */
function morph(mask: Uint8Array, w: number, h: number, r: number, dilate: boolean): Uint8Array {
  const pass = (src: Uint8Array, horizontal: boolean) => {
    const out = new Uint8Array(src.length);
    for (let y = 0; y < h; y++)
      for (let x = 0; x < w; x++) {
        let v = dilate ? 0 : 1;
        for (let k = -r; k <= r; k++) {
          const xx = horizontal ? x + k : x;
          const yy = horizontal ? y : y + k;
          // outside the image counts as background for a dilate and as foreground for an erode, so edges stay put
          const s = xx < 0 || yy < 0 || xx >= w || yy >= h ? (dilate ? 0 : 1) : src[yy * w + xx]!;
          if (dilate ? s : !s) {
            v = dilate ? 1 : 0;
            break;
          }
        }
        out[y * w + x] = v;
      }
    return out;
  };
  return pass(pass(mask, true), false);
}

/** Shrinks the person by `r` pixels: their edge pixels are part wall (anti-aliasing), so tones are sampled inside it. */
export function erode(mask: Uint8Array, w: number, h: number, r = 3): Uint8Array {
  return morph(mask, w, h, r, false);
}

/** Morphological close (dilate, then erode): fills pinholes and hairline gaps in the person without growing them. */
export function close(mask: Uint8Array, w: number, h: number, r = 2): Uint8Array {
  return morph(morph(mask, w, h, r, true), w, h, r, false);
}

/** Keeps only the largest 4-connected foreground region (drops stray specks the flood fill left behind). */
export function largestComponent(mask: Uint8Array, w: number, h: number): Uint8Array {
  const label = new Int32Array(w * h);
  const queue = new Int32Array(w * h);
  let best = 0;
  let bestSize = 0;
  let next = 0;
  for (let start = 0; start < mask.length; start++) {
    if (!mask[start] || label[start]) continue;
    const id = ++next;
    let head = 0;
    let tail = 0;
    label[start] = id;
    queue[tail++] = start;
    while (head < tail) {
      const p = queue[head++]!;
      const x = p % w;
      for (const q of [x > 0 ? p - 1 : -1, x < w - 1 ? p + 1 : -1, p - w, p + w]) {
        if (q < 0 || q >= mask.length || !mask[q] || label[q]) continue;
        label[q] = id;
        queue[tail++] = q;
      }
    }
    if (tail > bestSize) {
      bestSize = tail;
      best = id;
    }
  }
  const out = new Uint8Array(mask.length);
  for (let i = 0; i < out.length; i++) out[i] = label[i] === best && best > 0 ? 1 : 0;
  return out;
}

/** Where the head is: its top row, its width at forehead/eye height and its centre. */
export function headOf(mask: Uint8Array, w: number, h: number) {
  const count = (y: number) => {
    let n = 0;
    for (let x = 0; x < w; x++) n += mask[y * w + x]!;
    return n;
  };
  let top = 0;
  while (top < h - 1 && count(top) <= w * 0.02) top++;
  const probe = Math.min(h - 1, top + Math.round((h - top) * 0.25));
  let left = 0;
  let right = w - 1;
  while (left < w - 1 && !mask[probe * w + left]) left++;
  while (right > 0 && !mask[probe * w + right]) right--;
  return { top, width: Math.max(1, right - left + 1), cx: (left + right) / 2 };
}

const clampBox = (b: Box, w: number, h: number): Box => {
  const bw = Math.min(b.w, w);
  const bh = Math.min(b.h, h);
  return {
    x: Math.round(Math.min(Math.max(0, b.x), w - bw)),
    y: Math.round(Math.min(Math.max(0, b.y), h - bh)),
    w: Math.round(bw),
    h: Math.round(bh),
  };
};

/** Head and shoulders at 4:5, centred on the face, with a little air above the hair. */
export function portraitCrop(mask: Uint8Array, w: number, h: number): Box {
  const head = headOf(mask, w, h);
  const cw = head.width * 1.6;
  return clampBox({ x: head.cx - cw / 2, y: head.top - cw * 0.07, w: cw, h: cw * 1.25 }, w, h);
}

/** The head alone, square (the 40 px Contact avatar: at that size shoulders would only take squares from the face). */
export function headCrop(mask: Uint8Array, w: number, h: number): Box {
  const head = headOf(mask, w, h);
  const cw = head.width * 1.25;
  return clampBox({ x: head.cx - cw / 2, y: head.top - cw * 0.06, w: cw, h: cw }, w, h);
}

/**
 * The average of a plane over each cell of a `cols × rows` grid laid over `box`. With `only`, only the pixels where
 * that mask is 1 count: a cell on the edge of the hair then averages hair, not hair and white wall, which would
 * otherwise come out as the brightest squares and draw a speckled halo around the head.
 */
function cellMeans(plane: Plane, box: Box, cols: number, rows: number, only?: Plane): Float64Array {
  const out = new Float64Array(cols * rows);
  for (let r = 0; r < rows; r++) {
    const y0 = box.y + Math.floor((r * box.h) / rows);
    const y1 = Math.max(y0 + 1, box.y + Math.floor(((r + 1) * box.h) / rows));
    for (let c = 0; c < cols; c++) {
      const x0 = box.x + Math.floor((c * box.w) / cols);
      const x1 = Math.max(x0 + 1, box.x + Math.floor(((c + 1) * box.w) / cols));
      let sum = 0;
      let n = 0;
      for (let y = y0; y < y1; y++)
        for (let x = x0; x < x1; x++) {
          const i = y * plane.width + x;
          if (only && !only.data[i]) continue;
          sum += plane.data[i]!;
          n++;
        }
      out[r * cols + c] = n ? sum / n : 0;
    }
  }
  return out;
}

const percentile = (sorted: number[], p: number) =>
  sorted.length ? sorted[Math.min(sorted.length - 1, Math.floor((sorted.length * p) / 100))]! : 0;

/** 4 × 4 ordered (Bayer) dither thresholds, 0–15. */
const BAYER = [
  [0, 8, 2, 10],
  [12, 4, 14, 6],
  [3, 11, 1, 9],
  [15, 7, 13, 5],
];

export type ToneOptions = {
  /** How much of the tone comes from ranking (equalising) the face's tones rather than the plain stretch, 0–1. */
  equalize?: number;
  /** How strongly small dark features (brows, eyes, mouth) are pushed darker, 0–1. */
  edge?: number;
  /** Ordered dither strength, 0 (none) to 1. */
  dither?: number;
};

export type ToneInput = {
  /** Luminance, lightly blurred (removes skin texture). */
  lum: Plane;
  /** Luminance blurred wide: lum minus this is the small-feature detail. */
  wide: Plane;
  /** 1 = person, 0 = background. */
  mask: Plane;
  /** Where tones are sampled (default: the mask). The mask shrunk a little keeps wall-tinted edge pixels out. */
  sample?: Plane;
};

/**
 * Tones for each cell in 0–1 (or null for background): the stretch, the equalisation and the feature pass.
 * Shared by the level grid and the ASCII art, so both read the same.
 */
export function cellTones(
  input: ToneInput,
  box: Box,
  cols: number,
  rows: number,
  { equalize = 1, edge = 1 }: ToneOptions = {},
): (number | null)[] {
  const sample = input.sample ?? input.mask;
  const lum = cellMeans(input.lum, box, cols, rows, sample);
  const wide = cellMeans(input.wide, box, cols, rows, sample);
  const cover = cellMeans(input.mask, box, cols, rows);
  const fg: number[] = [];
  for (let i = 0; i < lum.length; i++) if (cover[i]! > 0.5) fg.push(lum[i]!);
  const sorted = fg.slice().sort((a, b) => a - b);
  const lo = percentile(sorted, 2);
  const hi = percentile(sorted, 98);
  const rank = (v: number) => {
    // index of the first value ≥ v, as a fraction: ties share the lower rank
    let a = 0;
    let b = sorted.length;
    while (a < b) {
      const m = (a + b) >> 1;
      if (sorted[m]! < v) a = m + 1;
      else b = m;
    }
    return sorted.length ? a / sorted.length : 0;
  };
  const out: (number | null)[] = [];
  for (let i = 0; i < lum.length; i++) {
    if (cover[i]! <= 0.5) {
      out.push(null);
      continue;
    }
    const stretched = Math.min(1, Math.max(0, (lum[i]! - lo) / Math.max(1, hi - lo)));
    const tone = stretched * (1 - equalize) + rank(lum[i]!) * equalize;
    const detail = Math.max(0, wide[i]! - lum[i]!); // > 0 where a small feature is darker than its surroundings
    out.push(tone - Math.min(0.45, (detail / 40) * edge));
  }
  return out;
}

/** Contribution levels for one grid: background 0, the person 1–4 (dithered). */
export function toLevels(
  input: ToneInput,
  box: Box,
  cols: number,
  rows: number,
  opts: ToneOptions = {},
): Uint8Array {
  const { dither = 0.7 } = opts;
  const tones = cellTones(input, box, cols, rows, opts);
  const out = new Uint8Array(cols * rows);
  tones.forEach((t, i) => {
    if (t === null) return;
    const x = i % cols;
    const y = (i - x) / cols;
    const d = (BAYER[y % 4]![x % 4]! + 0.5) / 16 - 0.5;
    out[i] = (1 + Math.min(3, Math.max(0, Math.floor(t * 4 + d * dither)))) as Level;
  });
  return out;
}

/** The terminal's ramp, sparse to dense. On a dark terminal a dense character reads bright. */
export const ASCII_RAMP = " .:-=+*#%@";

/**
 * ASCII art for the terminal's `whoami`. A character cell is about twice as tall as it is wide, so there are half as
 * many rows per column as in the grids. The person never uses the space character, so dark hair still shows.
 */
export function toAscii(input: ToneInput, box: Box, cols: number, opts: ToneOptions = {}): string[] {
  const rows = Math.max(1, Math.round(((cols * box.h) / box.w) * 0.5));
  const tones = cellTones(input, box, cols, rows, opts);
  const top = ASCII_RAMP.length - 1;
  const lines: string[] = [];
  for (let r = 0; r < rows; r++) {
    let line = "";
    for (let c = 0; c < cols; c++) {
      const t = tones[r * cols + c]!;
      line += t === null ? " " : ASCII_RAMP[1 + Math.min(top - 1, Math.max(0, Math.floor(t * top)))];
    }
    lines.push(line.trimEnd());
  }
  while (lines.length && lines[0] === "") lines.shift();
  while (lines.length && lines.at(-1) === "") lines.pop();
  return lines;
}
