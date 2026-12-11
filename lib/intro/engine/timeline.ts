/**
 * The intro engine's timeline (docs/INTRO.md): beats 2–5 of the opening sequence, drawn as flat squares on one
 * canvas. Pure: `drawFrame(ctx, prepared, geometry, t)` paints the frame at `t` ms after the first paint, so the same
 * code runs in the worker (OffscreenCanvas), on the main thread, and under `window.__intro.seek(ms)` in tests.
 *
 *   beat 2  rain       the real contribution year (53 weeks × 7 days) falls in, oldest week first
 *   beat 3  "Hi"       every portrait square takes off from a contribution square and lands as Vishal's portrait
 *   beat 4  "GRID"     the squares flip: half go dark, the rest re-level into GRID's face, which blinks
 *   beat 5  hand-over  the face shrinks and flies to its home (Omnibar / dock); the cover dissolves from the middle
 *
 * Beat 1 (the boot log) and every line of text are HTML and CSS (styles/intro.css), timed to the same table.
 */
import type { PixelGrid } from "@/lib/portrait/grid";

export type Kind = "full" | "short";
export type Beats = {
  rain: [number, number];
  hi: [number, number];
  grid: [number, number];
  out: [number, number];
  end: number;
};

/** Desktop, phone and short timings (ms). The CSS in styles/intro.css uses the same numbers. */
export const BEATS: Record<"wide" | "phone" | "short", Beats> = {
  wide: { rain: [800, 2200], hi: [2200, 3600], grid: [3600, 4600], out: [4600, 5600], end: 5600 },
  phone: { rain: [700, 1800], hi: [1800, 3000], grid: [3000, 3900], out: [3900, 4800], end: 4800 },
  short: { rain: [0, 0], hi: [0, 350], grid: [350, 650], out: [650, 1000], end: 1000 },
};
/** The engine must take the stage by then, or the CSS fallback plays instead (and the engine stays out). */
export const CLAIM_BY: Record<Kind, number> = { full: 1400, short: 400 };
/** The shortest rain when the engine joins late: the end time never moves, the rain shrinks. */
const MIN_RAIN = 400;

export function beatsFor(kind: Kind, phone: boolean, join = 0): Beats {
  const b = kind === "short" ? BEATS.short : phone ? BEATS.phone : BEATS.wide;
  if (kind === "short") return b;
  const start = Math.min(Math.max(b.rain[0], join), b.rain[1] - MIN_RAIN);
  return { ...b, rain: [start, b.rain[1]] };
}

/** GRID's resting face, 5 × 5 (as GridFace's idle pattern): two eyes and a smile. */
const LIT = new Set(["1,1", "3,1", "0,3", "4,3", "1,4", "2,4", "3,4"]);
const EYES = new Set(["1,1", "3,1"]);

export const WEEKS = 53;
export const DAYS = 7;

export type Prepared = {
  grid: PixelGrid;
  /** The rain's levels, week by week (oldest first), 7 days each. */
  rain: Uint8Array;
  /** Portrait cells with a level (the squares that fly in beat 3), and per cell: its rain square and its delay 0–1. */
  lit: Uint32Array;
  src: Uint16Array;
  delay: Float32Array;
  /** Per cell: its level in GRID's face (0 = goes dark), whether it is an eye, and when it flips (0–1). */
  face: Uint8Array;
  eye: Uint8Array;
  flip: Float32Array;
  /** The face's box, in cells. */
  faceBox: { c: number; r: number; size: number };
};

/** A fixed hash, so the run is the same every time (and in every test). */
const hash = (i: number) => {
  let x = (i + 1) * 2654435761;
  x ^= x >>> 15;
  x = Math.imul(x, 2246822519);
  x ^= x >>> 13;
  return (x >>> 0) / 4294967296;
};

export function prepare(grid: PixelGrid, rain: Uint8Array): Prepared {
  const { cols, rows, cells } = grid;
  const n = cols * rows;
  const pool: number[] = [];
  for (let i = 0; i < rain.length; i++) if (rain[i]! > 0) pool.push(i);
  if (!pool.length) for (let i = 0; i < rain.length; i++) pool.push(i);

  const litList: number[] = [];
  for (let i = 0; i < n; i++) if (cells[i]! > 0) litList.push(i);
  const lit = Uint32Array.from(litList);
  const src = new Uint16Array(lit.length);
  const delay = new Float32Array(lit.length);
  const cx = (cols - 1) / 2;
  const cy = (rows - 1) * 0.4;
  const maxRing = Math.max(cx, rows - cy);
  for (let k = 0; k < lit.length; k++) {
    const i = lit[k]!;
    const c = i % cols;
    const r = (i - c) / cols;
    src[k] = pool[Math.floor(hash(i) * pool.length)]!;
    const ring = Math.max(Math.abs(c - cx), Math.abs(r - cy)) / maxRing;
    delay[k] = Math.min(1, 0.65 * ring + 0.35 * hash(i + 7919));
  }

  // GRID's face, drawn big on the same grid: one face pixel per `blk` × `blk` cells, centred on the portrait's face
  const blk = Math.floor((cols * 0.94) / 5);
  const fc0 = Math.floor((cols - 5 * blk) / 2);
  const fr0 = Math.max(0, Math.min(rows - 5 * blk, Math.round(rows * 0.42 - 2.5 * blk)));
  const face = new Uint8Array(n);
  const eye = new Uint8Array(n);
  const flip = new Float32Array(n);
  const fcx = fc0 + 2.5 * blk;
  const fcy = fr0 + 2.5 * blk;
  const fmax = Math.max(fcx, cols - fcx, fcy, rows - fcy);
  for (let i = 0; i < n; i++) {
    const c = i % cols;
    const r = (i - c) / cols;
    const fx = Math.floor((c - fc0) / blk);
    const fy = Math.floor((r - fr0) / blk);
    if (c >= fc0 && r >= fr0 && fx < 5 && fy < 5) {
      const key = `${fx},${fy}`;
      face[i] = LIT.has(key) ? 4 : 1;
      eye[i] = EYES.has(key) ? 1 : 0;
    }
    const ring = Math.max(Math.abs(c + 0.5 - fcx), Math.abs(r + 0.5 - fcy)) / fmax;
    flip[i] = Math.min(1, 0.75 * ring + 0.25 * hash(i + 104729));
  }
  return { grid, rain, lit, src, delay, face, eye, flip, faceBox: { c: fc0, r: fr0, size: 5 * blk } };
}

export type Geometry = {
  w: number;
  h: number;
  /** Portrait: pitch, square size, top left. */
  p: number;
  pc: number;
  px: number;
  py: number;
  /** Rain: pitch, square size, top left. */
  rp: number;
  rc: number;
  rx: number;
  ry: number;
  /** Where the face lands (centre and size, CSS px). */
  target: { x: number; y: number; s: number };
  /** The dissolve's tiles. */
  tc: number;
  tr: number;
};

export function geometry(
  dims: { cols: number; rows: number },
  w: number,
  h: number,
  target: { x: number; y: number; s: number },
): Geometry {
  const { cols, rows } = dims;
  const p = Math.max(2, Math.floor(Math.min((h * 0.56) / rows, (w * 0.8) / cols)));
  const pc = p >= 4 ? p - 1 : p;
  const rp = Math.max(3, Math.min(18, Math.floor((w * 0.88) / WEEKS)));
  const rc = rp - Math.max(1, Math.round(rp * 0.22));
  const landscape = w >= h;
  return {
    w,
    h,
    p,
    pc,
    px: Math.round((w - cols * p) / 2),
    py: Math.max(8, Math.round(h * 0.42 - (rows * p) / 2)),
    rp,
    rc,
    rx: Math.round((w - WEEKS * rp) / 2),
    ry: Math.round(h * 0.42 - (DAYS * rp) / 2),
    target,
    tc: landscape ? 12 : 8,
    tr: landscape ? 8 : 12,
  };
}

export const clamp01 = (x: number) => (x < 0 ? 0 : x > 1 ? 1 : x);
const outCubic = (x: number) => 1 - (1 - x) ** 3;
const inOutCubic = (x: number) => (x < 0.5 ? 4 * x * x * x : 1 - (-2 * x + 2) ** 3 / 2);
/** A square snaps through 4 heights (DESIGN-V4: squares step, never fade). */
const step4 = (x: number) => Math.round(clamp01(x) * 4) / 4;

/** Rects batched per level, so a frame is at most 5 fills (+1 for the fading rain). */
class Batch {
  private xs: Float32Array[] = [];
  private n = new Int32Array(5);
  constructor(cap: number) {
    for (let l = 0; l < 5; l++) this.xs.push(new Float32Array(cap * 4));
  }
  reset() {
    this.n.fill(0);
  }
  add(level: number, x: number, y: number, w: number, h: number) {
    const buf = this.xs[level]!;
    const k = this.n[level]!;
    if (k + 4 > buf.length) return;
    buf[k] = x;
    buf[k + 1] = y;
    buf[k + 2] = w;
    buf[k + 3] = h;
    this.n[level] = k + 4;
  }
  flush(ctx: Ctx, colors: readonly string[], hairline: boolean) {
    for (let l = 0; l < 5; l++) {
      const k = this.n[l]!;
      if (!k) continue;
      const buf = this.xs[l]!;
      ctx.beginPath();
      for (let j = 0; j < k; j += 4) ctx.rect(buf[j]!, buf[j + 1]!, buf[j + 2]!, buf[j + 3]!);
      if (l === 0 && hairline) {
        ctx.strokeStyle = colors[0]!;
        ctx.lineWidth = 1;
        ctx.stroke();
      } else {
        ctx.fillStyle = colors[l]!;
        ctx.fill();
      }
    }
  }
}

type Ctx = CanvasRenderingContext2D | OffscreenCanvasRenderingContext2D;

export type Renderer = { draw: (t: number) => void; resize: (g: Geometry) => void };

/**
 * colors: [empty square, level 1 … level 4, page background]. `hairline`: draw empty squares as outlines, so the frames
 * stay close to the finished page's colours (the Speed Index lever, docs/INTRO.md).
 */
export function renderer(
  ctx: Ctx,
  prep: Prepared,
  beats: Beats,
  colors: readonly string[],
  geo: Geometry,
  hairline = false,
): Renderer {
  const { cols } = prep.grid;
  const n = prep.grid.cells.length;
  const batch = new Batch(Math.max(n, WEEKS * DAYS) + 8);
  const fade = new Batch(WEEKS * DAYS + 8);
  let g = geo;

  const rainPos = (j: number, t: number) => {
    const w = Math.floor(j / DAYS);
    const d = j % DAYS;
    const [a, b] = beats.rain;
    const dur = b - a;
    const s = a + (w / WEEKS) * dur * 0.55 + d * 12;
    const p = outCubic(clamp01((t - s) / (dur * 0.42)));
    const y1 = g.ry + d * g.rp;
    const y0 = -g.rp * (DAYS - d) - 24;
    return { x: g.rx + w * g.rp, y: y0 + (y1 - y0) * p, shown: t >= s };
  };

  const draw = (t: number) => {
    ctx.setTransform(1, 0, 0, 1, 0, 0);
    const dpr = (ctx.canvas as { width: number }).width / g.w;
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    ctx.clearRect(0, 0, g.w, g.h);
    const [o0, o1] = beats.out;
    const odur = o1 - o0;

    // the cover: the whole page until the hand-over, then tiles pop off from the middle out
    ctx.fillStyle = colors[5]!;
    if (t < o0) ctx.fillRect(0, 0, g.w, g.h);
    else {
      const tw = g.w / g.tc;
      const th = g.h / g.tr;
      ctx.beginPath();
      for (let r = 0; r < g.tr; r++)
        for (let c = 0; c < g.tc; c++) {
          const ring = Math.floor(Math.max(Math.abs(c - (g.tc - 1) / 2), Math.abs(r - (g.tr - 1) / 2)));
          const jit = ((r * g.tc + c) * 7 + (((r * g.tc + c) * 13) % 5)) % 4;
          const at = o0 + odur * (0.12 + ring * 0.09 + jit * 0.03);
          if (t < at) ctx.rect(Math.floor(c * tw), Math.floor(r * th), Math.ceil(tw) + 1, Math.ceil(th) + 1);
        }
      ctx.fill();
    }

    batch.reset();
    fade.reset();
    const [h0, h1] = beats.hi;
    const hdur = h1 - h0;
    const [g0, g1] = beats.grid;
    const gdur = g1 - g0;
    const cells = prep.grid.cells;

    // beat 2: the rain (and it fading out, in steps, as the portrait takes off from it)
    if (beats.rain[1] > beats.rain[0] && t >= beats.rain[0] && t < h0 + hdur * 0.6) {
      const out = t < h0 ? 0 : step4((t - h0) / (hdur * 0.6));
      const target = out > 0 ? fade : batch;
      for (let j = 0; j < prep.rain.length; j++) {
        const q = rainPos(j, t);
        if (!q.shown) continue;
        target.add(prep.rain[j]!, q.x, q.y, g.rc, g.rc);
      }
      if (out > 0) {
        ctx.globalAlpha = 1 - out;
        fade.flush(ctx, colors, hairline);
        ctx.globalAlpha = 1;
      }
    }

    if (t >= h0 && t < g0) {
      // beat 3: every lit portrait square flies in from a rain square (full), or flips in from the middle (short)
      const fly = beats.rain[1] > beats.rain[0];
      for (let k = 0; k < prep.lit.length; k++) {
        const i = prep.lit[k]!;
        const c = i % cols;
        const r = (i - c) / cols;
        const x1 = g.px + c * g.p;
        const y1 = g.py + r * g.p;
        if (!fly) {
          const shown = step4((t - h0 - prep.delay[k]! * hdur * 0.55) / (hdur * 0.4));
          if (shown <= 0) continue;
          const hh = Math.max(1, Math.round(g.pc * shown));
          batch.add(cells[i]!, x1, y1 + Math.floor((g.pc - hh) / 2), g.pc, hh);
          continue;
        }
        const s = h0 + prep.delay[k]! * hdur * 0.45;
        if (t < s) continue;
        const p = inOutCubic(clamp01((t - s) / (hdur * 0.45)));
        const j = prep.src[k]!;
        const w = Math.floor(j / DAYS);
        const d = j % DAYS;
        const x0 = g.rx + w * g.rp;
        const y0 = g.ry + d * g.rp;
        const size = g.rc + (g.pc - g.rc) * p;
        const level = p < 0.5 ? Math.max(1, prep.rain[j]!) : cells[i]!;
        batch.add(level, x0 + (x1 - x0) * p, y0 + (y1 - y0) * p, size, size);
      }
    } else if (t >= g0 && t < o0) {
      // beat 4: each square flips (squash, swap, open) from the portrait's level to the face's; the eyes blink once
      const blink = t >= g0 + gdur * 0.72 && t < g0 + gdur * 0.72 + 160;
      for (let i = 0; i < n; i++) {
        const from = cells[i]!;
        const to = prep.face[i]!;
        if (!from && !to) continue;
        const s = g0 + prep.flip[i]! * gdur * 0.45;
        const p = clamp01((t - s) / 180);
        const level = p < 0.5 ? from : to;
        if (!level) continue;
        let k = step4(Math.abs(1 - 2 * p));
        if (p >= 1 && blink && prep.eye[i]) k = 0.25;
        if (k <= 0) continue;
        const c = i % cols;
        const r = (i - c) / cols;
        const hh = Math.max(1, Math.round(g.pc * k));
        batch.add(level, g.px + c * g.p, g.py + r * g.p + Math.floor((g.pc - hh) / 2), g.pc, hh);
      }
    } else if (t >= o0 && t < o1) {
      // beat 5: the face shrinks and flies to its home, then is gone
      const fb = prep.faceBox;
      const fsize = fb.size * g.p;
      const fx = g.px + fb.c * g.p + fsize / 2;
      const fy = g.py + fb.r * g.p + fsize / 2;
      const p = inOutCubic(clamp01((t - o0) / (odur * 0.75)));
      if (t < o0 + odur * 0.9) {
        const sc = 1 + (g.target.s / fsize - 1) * p;
        const cx = fx + (g.target.x - fx) * p;
        const cy = fy + (g.target.y - fy) * p;
        const size = Math.max(0.5, g.pc * sc);
        for (let i = 0; i < n; i++) {
          const level = prep.face[i]!;
          if (!level) continue;
          const c = i % cols;
          const r = (i - c) / cols;
          batch.add(level, cx + (g.px + c * g.p - fx) * sc, cy + (g.py + r * g.p - fy) * sc, size, size);
        }
      }
    }
    batch.flush(ctx, colors, hairline);
  };

  return {
    draw,
    resize: (next) => {
      g = next;
    },
  };
}
