import { readFileSync, statSync } from "node:fs";
import sharp from "sharp";
import { describe, expect, it } from "vitest";
import {
  ASCII_RAMP,
  close,
  headOf,
  largestComponent,
  portraitCrop,
  segment,
  toAscii,
  toLevels,
  type Plane,
  type RgbImage,
} from "@/lib/portrait/build";
import { FLIP_MS, REVEAL_MS, fitGrid, flipShown, revealOrder } from "@/lib/portrait/canvas";
import { decodeGrid, decodeRle, encodeRle, levelAt } from "@/lib/portrait/grid";
import { PortraitAsciiSchema, PortraitSchema } from "@/lib/portrait/schema";

/**
 * A tiny stand-in for the real photo (40 × 50): white background, a dark head at the top, a navy blazer at the
 * bottom with a WHITE shirt down its middle that touches the bottom edge. That last part is the trap: a "near white
 * = background" cut deletes the shirt.
 */
const W = 40;
const H = 50;
const SHIRT = { x0: 17, x1: 23, y0: 34, y1: H }; // the white strip, down to the last row
function fixture(): RgbImage {
  const data = new Uint8Array(W * H * 3).fill(255);
  const put = (x: number, y: number, rgb: [number, number, number]) => data.set(rgb, (y * W + x) * 3);
  for (let y = 0; y < H; y++)
    for (let x = 0; x < W; x++) {
      const head = (x - 20) ** 2 / 81 + (y - 16) ** 2 / 121 <= 1; // an ellipse, rows 5–27
      const neck = x >= 17 && x <= 23 && y >= 26 && y < 32;
      const blazer = y >= 32 && x >= 4 && x <= 35;
      const shirt = x >= SHIRT.x0 && x < SHIRT.x1 && y >= SHIRT.y0;
      if (shirt) put(x, y, [250, 250, 252]);
      else if (blazer) put(x, y, [20, 30, 60]);
      else if (neck) put(x, y, [170, 120, 90]);
      else if (head) put(x, y, y < 12 ? [20, 18, 18] : [180, 130, 100]); // hair on top, skin below
    }
  return { data, width: W, height: H };
}
const plane = (data: Uint8Array): Plane => ({ data, width: W, height: H });
const lumOf = (img: RgbImage) => {
  const out = new Uint8Array(img.width * img.height);
  for (let i = 0; i < out.length; i++)
    out[i] = Math.round(
      0.299 * img.data[i * 3]! + 0.587 * img.data[i * 3 + 1]! + 0.114 * img.data[i * 3 + 2]!,
    );
  return out;
};

describe("run-length encoding", () => {
  it("round-trips any sequence of levels", () => {
    for (const cells of [
      [0],
      [4, 4, 4],
      [0, 0, 1, 2, 2, 2, 3, 4, 0],
      Array.from({ length: 500 }, (_, i) => (i * 7) % 5),
    ]) {
      const rle = encodeRle(cells);
      expect(Array.from(decodeRle(rle, cells.length))).toEqual(cells);
      expect(rle.length % 2).toBe(0);
    }
    expect(encodeRle([0, 0, 0, 3, 3])).toEqual([3, 0, 2, 3]);
  });

  it("refuses runs that do not cover the grid exactly, or a level outside 0–4", () => {
    expect(() => decodeRle([3, 0], 4)).toThrow();
    expect(() => decodeRle([5, 0], 4)).toThrow();
    expect(() => decodeRle([4, 5], 4)).toThrow();
    expect(() => decodeRle([0, 1, 4, 1], 4)).toThrow();
    expect(() => decodeRle([4], 4)).toThrow();
  });

  it("reads a level by column and row, and 0 outside the grid", () => {
    const g = decodeGrid({ cols: 3, rows: 2, rle: encodeRle([0, 1, 2, 3, 4, 0]) });
    expect(levelAt(g, 1, 0)).toBe(1);
    expect(levelAt(g, 1, 1)).toBe(4);
    expect(levelAt(g, -1, 0)).toBe(0);
    expect(levelAt(g, 3, 0)).toBe(0);
    expect(levelAt(g, 0, 2)).toBe(0);
  });
});

describe("segmentation", () => {
  const img = fixture();
  const mask = largestComponent(close(segment(img), W, H, 1), W, H);
  const shirtKept = () => {
    let kept = 0;
    let total = 0;
    for (let y = SHIRT.y0; y < SHIRT.y1; y++)
      for (let x = SHIRT.x0; x < SHIRT.x1; x++) {
        total++;
        kept += mask[y * W + x]!;
      }
    return kept / total;
  };

  it("keeps the white shirt that touches the bottom edge", () => {
    expect(shirtKept()).toBe(1);
  });

  it("where a near-white threshold would have deleted it", () => {
    const lum = lumOf(img);
    let naive = 0;
    for (let y = SHIRT.y0; y < SHIRT.y1; y++)
      for (let x = SHIRT.x0; x < SHIRT.x1; x++) naive += lum[y * W + x]! < 235 ? 1 : 0;
    expect(naive).toBe(0);
  });

  it("marks the white background, hair, face and blazer correctly", () => {
    expect(mask[0]).toBe(0); // top-left corner
    expect(mask[W - 1]).toBe(0);
    expect(mask[(H - 1) * W]).toBe(0); // bottom-left, beside the blazer
    expect(mask[8 * W + 20]).toBe(1); // hair
    expect(mask[18 * W + 20]).toBe(1); // face
    expect(mask[40 * W + 8]).toBe(1); // blazer
  });

  it("close fills pinholes, and only the largest region survives", () => {
    const m = new Uint8Array(W * H);
    for (let y = 10; y < 30; y++) for (let x = 10; x < 30; x++) m[y * W + x] = 1;
    m[20 * W + 20] = 0; // a pinhole
    m[2 * W + 2] = 1; // a stray speck
    const out = largestComponent(close(m, W, H, 1), W, H);
    expect(out[20 * W + 20]).toBe(1);
    expect(out[2 * W + 2]).toBe(0);
  });
});

describe("crop and tones", () => {
  const img = fixture();
  const mask = largestComponent(close(segment(img), W, H, 1), W, H);
  const lum = plane(lumOf(img));
  const input = { lum, wide: lum, mask: plane(mask) };

  it("finds the head and crops 4:5 inside the photo", () => {
    const head = headOf(mask, W, H);
    expect(head.top).toBeGreaterThanOrEqual(4);
    expect(head.top).toBeLessThanOrEqual(7);
    expect(head.cx).toBeCloseTo(20, 0);
    const box = portraitCrop(mask, W, H);
    expect(box.h / box.w).toBeCloseTo(1.25, 1);
    expect(box.x).toBeGreaterThanOrEqual(0);
    expect(box.y).toBeGreaterThanOrEqual(0);
    expect(box.x + box.w).toBeLessThanOrEqual(W);
    expect(box.y + box.h).toBeLessThanOrEqual(H);
  });

  it("gives the background level 0 and the person levels 1–4 only", () => {
    const box = { x: 0, y: 0, w: W, h: H };
    const levels = toLevels(input, box, 20, 25);
    expect(levels.length).toBe(500);
    expect(levels[0]).toBe(0);
    for (let r = 0; r < 25; r++)
      for (let c = 0; c < 20; c++) {
        const inPerson = mask[(r * 2 + 1) * W + c * 2 + 1] === 1;
        const level = levels[r * 20 + c]!;
        expect(level).toBeGreaterThanOrEqual(0);
        expect(level).toBeLessThanOrEqual(4);
        if (level > 0) expect(inPerson || mask[r * 2 * W + c * 2] === 1).toBe(true);
      }
    // the dark hair still reads against the empty grid, and the shirt is the brightest part
    expect(levels[4 * 20 + 10]).toBeGreaterThanOrEqual(1);
    expect(Math.max(...levels.slice(22 * 20, 25 * 20))).toBe(4);
  });

  it("draws ASCII with no space inside the person and nothing wider than asked", () => {
    const lines = toAscii(input, { x: 0, y: 0, w: W, h: H }, 20);
    expect(lines.length).toBeGreaterThan(5);
    for (const l of lines) {
      expect(l.length).toBeLessThanOrEqual(20);
      for (const ch of l) expect(ASCII_RAMP).toContain(ch);
    }
    expect(lines.join("")).toMatch(/[@%#]/); // the shirt
  });
});

describe("drawing", () => {
  it("fits squares on whole device pixels, with a 1 px gap once a square is 2 px wide", () => {
    // the hero: 64 × 80 in 128 × 160 CSS px
    expect(fitGrid(64, 80, 128, 160, 1)).toMatchObject({ pitch: 2, cell: 2, width: 128, height: 160 });
    expect(fitGrid(64, 80, 128, 160, 2)).toMatchObject({ pitch: 4, cell: 3, width: 255, height: 319 });
    expect(fitGrid(64, 80, 128, 160, 3)).toMatchObject({ pitch: 6, cell: 5, width: 383, height: 479 });
    // never larger than its box, whatever the zoom
    for (const dpr of [1, 1.25, 1.5, 2, 2.625, 3]) {
      const f = fitGrid(36, 45, 72, 90, dpr);
      expect(f.width).toBeLessThanOrEqual(72 * dpr);
      expect(f.height).toBeLessThanOrEqual(90 * dpr);
      expect(Number.isInteger(f.pitch)).toBe(true);
    }
  });

  it("reveals from the middle of the face out", () => {
    const grid = { cols: 64, rows: 80, cells: new Uint8Array(64 * 80) };
    const order = revealOrder(grid);
    const at = (c: number, r: number) => order[r * 64 + c]!;
    expect(Math.min(...order)).toBeGreaterThanOrEqual(0);
    expect(Math.max(...order)).toBe(1);
    expect(at(32, 32)).toBeLessThan(at(10, 32)); // the face before the ears
    expect(at(32, 32)).toBeLessThan(at(32, 78)); // and before the shirt
    expect(at(0, 79)).toBeGreaterThan(0.8); // the corners last
  });

  it("flips a square in steps: all of it, three heights, none of it", () => {
    expect(flipShown(0, 0)).toBe(1);
    expect(flipShown(0, FLIP_MS / 2)).toBe(0.5);
    expect(flipShown(0, FLIP_MS)).toBe(0);
    expect(flipShown(1, REVEAL_MS - FLIP_MS)).toBe(1); // the last square has not started
    expect(flipShown(1, REVEAL_MS)).toBe(0); // and is gone exactly when the reveal ends
    const seen = new Set<number>();
    for (let t = 0; t <= FLIP_MS; t += 4) seen.add(flipShown(0, t));
    expect([...seen].sort()).toEqual([0, 0.25, 0.5, 0.75, 1]);
  });
});

describe("the committed portrait", () => {
  it("parses, and every grid has the size the site draws", () => {
    const data = PortraitSchema.parse(JSON.parse(readFileSync("generated/portrait.json", "utf8")));
    expect([data.grids.s20.cols, data.grids.s36.cols, data.grids.s64.cols]).toEqual([20, 36, 64]);
    expect(data.grids.s20.rows).toBe(20);
    expect(data.grids.s36.rows).toBe(45);
    expect(data.grids.s64.rows).toBe(80);
    const s64 = decodeGrid(data.grids.s64);
    const used = new Set(s64.cells);
    expect([...used].sort()).toEqual([0, 1, 2, 3, 4]); // it uses every level: a face, not a silhouette
  });

  it("has ASCII at both widths", () => {
    const ascii = PortraitAsciiSchema.parse(
      JSON.parse(readFileSync("generated/portrait-ascii.json", "utf8")),
    );
    expect(readFileSync("generated/portrait-ascii.txt", "utf8").trimEnd()).toBe(ascii.wide.join("\n"));
  });

  it("ships web photos under 60 KB with no metadata", async () => {
    for (const f of ["photo-1x.avif", "photo-1x.webp", "photo-2x.avif", "photo-2x.webp"]) {
      const file = `public/media/portrait/${f}`;
      expect(statSync(file).size).toBeLessThanOrEqual(60 * 1024);
      const meta = await sharp(file).metadata();
      expect(meta.exif).toBeUndefined();
      expect(meta.width! * 5).toBe(meta.height! * 4); // 4:5, the same crop as the grids
    }
  });
});
