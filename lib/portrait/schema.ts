import { z } from "zod";
import { decodeRle } from "./grid";

/**
 * The shape of generated/portrait.json and generated/portrait-ascii.json (written by scripts/portrait.mts, never by
 * hand). The script parses its output with these before writing, and a unit test parses the committed files, so a
 * malformed grid can never reach the site. The browser reads the JSON directly through lib/portrait/grid.ts.
 */
const BoxSchema = z.object({
  x: z.number().int().nonnegative(),
  y: z.number().int().nonnegative(),
  w: z.number().int().positive(),
  h: z.number().int().positive(),
});

const GridSchema = z
  .object({
    cols: z.number().int().positive(),
    rows: z.number().int().positive(),
    rle: z.array(z.number().int().nonnegative()),
  })
  .refine(
    (g) => {
      try {
        decodeRle(g.rle, g.cols * g.rows);
        return true;
      } catch {
        return false;
      }
    },
    { message: "rle must cover cols × rows cells with levels 0–4" },
  );

export const PortraitSchema = z.object({
  version: z.literal(1),
  /** Where the 36- and 64-column grids (and the web photo) were cut from the source photo, in source pixels. */
  crop: BoxSchema,
  /** The head-only square the 20-column avatar was cut from. */
  head: BoxSchema,
  grids: z.object({ s20: GridSchema, s36: GridSchema, s64: GridSchema }),
});
export type PortraitData = z.infer<typeof PortraitSchema>;

export const PortraitAsciiSchema = z.object({
  /** 48 columns: the terminal dialog. */
  wide: z.array(z.string().max(48)).min(8),
  /** 24 columns: the hero's small terminal log. */
  narrow: z.array(z.string().max(24)).min(4),
});
export type PortraitAscii = z.infer<typeof PortraitAsciiSchema>;
