/**
 * pnpm portrait [--import <photo>] [--tol 38] [--equalize 1] [--edge 1] [--dither 0.7] [--crop x,y,w] [--head x,y,w]
 *
 * Builds Vishal's pixel portrait from his photo (docs/PORTRAIT.md). Run locally, never in the Vercel build.
 *
 *  --import <photo>  copy a new source photo to assets/portrait/source.jpeg first, re-encoded so no metadata survives
 *                    (assets/portrait/ is git-ignored: the original photo is never committed)
 *  --tol             how far from white the background may be (raise it if the mask eats the background's shadow)
 *  --equalize, --edge, --dither   tone controls, 0–1 (see lib/portrait/build.ts)
 *  --crop, --head    override the automatic 4:5 portrait crop or the square head crop (source pixels)
 *
 * Writes:
 *  generated/portrait.json          20/36/64-column level grids, run-length encoded (committed)
 *  generated/portrait-ascii.json    48- and 24-column ASCII for the terminal (committed)
 *  generated/portrait-ascii.txt     the 48-column ASCII, for people (committed)
 *  public/media/portrait/           photo-{1x,2x}.{avif,webp} for the reveal, pixel-64.png (committed)
 *  .portrait/                       mask.png and previews to review the result (git-ignored)
 */
import { mkdirSync, statSync, writeFileSync } from "node:fs";
import path from "node:path";
import sharp from "sharp";
import {
  close,
  erode,
  headCrop,
  largestComponent,
  portraitCrop,
  segment,
  toAscii,
  toLevels,
  type Box,
  type ToneInput,
} from "@/lib/portrait/build";
import { decodeGrid, encodeRle, type EncodedGrid, type PixelGrid } from "@/lib/portrait/grid";
import { PortraitAsciiSchema, PortraitSchema } from "@/lib/portrait/schema";

const arg = (name: string) => {
  const i = process.argv.indexOf(`--${name}`);
  return i > -1 ? process.argv[i + 1] : undefined;
};
const num = (name: string, fallback: number) => {
  const v = arg(name);
  return v === undefined ? fallback : Number(v);
};
const boxArg = (name: string, ratio: number): Box | undefined => {
  const v = arg(name);
  if (!v) return undefined;
  const [x, y, w] = v.split(",").map(Number);
  return { x: x!, y: y!, w: w!, h: Math.round(w! * ratio) };
};

const SOURCE = "assets/portrait/source.jpeg";
const MEDIA = "public/media/portrait";
const REVIEW = ".portrait";
const MAX_PHOTO_BYTES = 60 * 1024;
/** The contribution levels (styles/tokens.css --grid-0…4) and the page (--bg), for the PNGs. */
const LEVEL_RGB = [
  [0x16, 0x1b, 0x22],
  [0x0e, 0x44, 0x29],
  [0x00, 0x6d, 0x32],
  [0x26, 0xa6, 0x41],
  [0x39, 0xd3, 0x53],
] as const;
const BG_RGB = [0x0d, 0x11, 0x17] as const;

const imported = arg("import");
if (imported) {
  mkdirSync(path.dirname(SOURCE), { recursive: true });
  // .rotate() applies the EXIF orientation; sharp writes no metadata unless asked, so EXIF, GPS and ICC are dropped
  await sharp(imported).rotate().jpeg({ quality: 95 }).toFile(SOURCE);
  console.log(`✓ ${SOURCE} (copied from ${imported}, metadata stripped)`);
}

const source = sharp(SOURCE);
const { data: rgb, info } = await source.clone().removeAlpha().raw().toBuffer({ resolveWithObject: true });
const { width, height } = info;
const plane = async (sigma: number) => {
  let s = source.clone().toColourspace("b-w");
  if (sigma > 0) s = s.blur(sigma);
  return { data: new Uint8Array(await s.raw().toBuffer()), width, height };
};

const fg = largestComponent(
  close(segment({ data: new Uint8Array(rgb), width, height }, { tol: num("tol", 38) }), width, height, 2),
  width,
  height,
);
const input: ToneInput = {
  lum: await plane(2),
  wide: await plane(14),
  mask: { data: fg, width, height },
  sample: { data: erode(fg, width, height, 3), width, height },
};
const crop = boxArg("crop", 5 / 4) ?? portraitCrop(fg, width, height);
const head = boxArg("head", 1) ?? headCrop(fg, width, height);
const tone = { equalize: num("equalize", 1), edge: num("edge", 1), dither: num("dither", 0.7) };

const grid = (box: Box, cols: number): EncodedGrid => {
  const rows = Math.round((cols * box.h) / box.w);
  return { cols, rows, rle: encodeRle(toLevels(input, box, cols, rows, tone)) };
};
const portrait = PortraitSchema.parse({
  version: 1,
  crop,
  head,
  grids: { s20: grid(head, 20), s36: grid(crop, 36), s64: grid(crop, 64) },
});
const ascii = PortraitAsciiSchema.parse({
  wide: toAscii(input, crop, 48, tone),
  narrow: toAscii(input, crop, 24, tone),
});

writeFileSync("generated/portrait.json", JSON.stringify(portrait) + "\n");
writeFileSync("generated/portrait-ascii.json", JSON.stringify(ascii, null, 2) + "\n");
writeFileSync("generated/portrait-ascii.txt", ascii.wide.join("\n") + "\n");

/** A grid as an image: `cell` px squares with a `gap` of page background between them. */
async function gridPng(g: PixelGrid, cell: number, gap: number) {
  const pitch = cell + gap;
  const w = g.cols * pitch + gap;
  const h = g.rows * pitch + gap;
  const px = Buffer.alloc(w * h * 3);
  for (let i = 0; i < w * h; i++) px.set(BG_RGB, i * 3);
  for (let r = 0; r < g.rows; r++)
    for (let c = 0; c < g.cols; c++) {
      const colour = LEVEL_RGB[g.cells[r * g.cols + c]!]!;
      for (let y = 0; y < cell; y++)
        for (let x = 0; x < cell; x++) px.set(colour, ((gap + r * pitch + y) * w + gap + c * pitch + x) * 3);
    }
  return sharp(px, { raw: { width: w, height: h, channels: 3 } }).png({ palette: true, compressionLevel: 9 });
}

mkdirSync(MEDIA, { recursive: true });
const photo = source.clone().extract({ left: crop.x, top: crop.y, width: crop.w, height: crop.h });
for (const [scale, w] of [
  ["1x", 240],
  ["2x", 480],
] as const) {
  const sized = photo.clone().resize({ width: w, height: Math.round(w * 1.25), kernel: "lanczos3" });
  await sized.clone().avif({ quality: 55, effort: 6 }).toFile(`${MEDIA}/photo-${scale}.avif`);
  await sized.clone().webp({ quality: 80, effort: 6 }).toFile(`${MEDIA}/photo-${scale}.webp`);
}
for (const f of ["photo-1x.avif", "photo-1x.webp", "photo-2x.avif", "photo-2x.webp"]) {
  const bytes = statSync(`${MEDIA}/${f}`).size;
  if (bytes > MAX_PHOTO_BYTES) throw new Error(`${f} is ${bytes} bytes, over the 60 KB budget`);
}
const s64 = decodeGrid(portrait.grids.s64);
await (await gridPng(s64, 3, 1)).toFile(`${MEDIA}/pixel-64.png`);

mkdirSync(REVIEW, { recursive: true });
await sharp(Buffer.from(fg.map((v) => v * 255)), { raw: { width, height, channels: 1 } })
  .resize({ width: Math.round(width / 2) })
  .png()
  .toFile(`${REVIEW}/mask.png`);
for (const key of ["s20", "s36", "s64"] as const) {
  await (
    await gridPng(decodeGrid(portrait.grids[key]), 9, 2)
  ).toFile(`${REVIEW}/preview-${key.slice(1)}.png`);
}
writeFileSync(`${REVIEW}/ascii-narrow.txt`, ascii.narrow.join("\n") + "\n");

const size = (f: string) => `${(statSync(f).size / 1024).toFixed(1)} KB`;
console.log(
  `✓ crop ${crop.w}×${crop.h} at ${crop.x},${crop.y}; head ${head.w}×${head.h} at ${head.x},${head.y}`,
);
console.log(`✓ generated/portrait.json (${size("generated/portrait.json")}), portrait-ascii.{json,txt}`);
console.log(
  `✓ ${MEDIA}: photo-1x.avif ${size(`${MEDIA}/photo-1x.avif`)}, photo-1x.webp ${size(`${MEDIA}/photo-1x.webp`)}, ` +
    `photo-2x.avif ${size(`${MEDIA}/photo-2x.avif`)}, photo-2x.webp ${size(`${MEDIA}/photo-2x.webp`)}, pixel-64.png ${size(`${MEDIA}/pixel-64.png`)}`,
);
console.log(`✓ review: ${REVIEW}/mask.png, preview-{20,36,64}.png, ascii-narrow.txt`);
