# Vishal's pixel portrait

Vishal's photo, redrawn as contribution squares. It appears in these places:

| Where                         | Size                      | How it is drawn                                                         |
| ----------------------------- | ------------------------- | ----------------------------------------------------------------------- |
| Hero, `~/vishalbg — whoami`   | 64 columns (128 × 160 px) | canvas, lazy, on idle; hover, focus or tap shows the real photo         |
| Opening sequence (V5 Phase 2) | 64 (desktop), 36 (phones) | the intro engine's canvas                                               |
| Terminal `whoami`             | 48 or 24 characters       | ASCII art (`generated/portrait-ascii.json`), hidden from screen readers |
| GRID's 30-second brief        | 36 columns (72 × 90 px)   | canvas, lazy, inside the chat chunk                                     |
| Contact, "Message Vishal"     | 20 × 20 (40 px)           | server-rendered SVG, one path per level, no JavaScript                  |
| Home social card              | 64 columns                | `public/media/portrait/pixel-64.png`, read at build time                |

## Making it

```bash
pnpm portrait --import ~/Downloads/image123.jpeg   # first time, or with a new photo
pnpm portrait                                       # re-run with other settings
```

`scripts/portrait.mts` runs **locally only**, never in the Vercel build.

- `--import` re-encodes the photo into `assets/portrait/source.jpeg` with sharp, so no EXIF, GPS or ICC data survives.
- **That folder is git-ignored. The original photo is never committed.**
- Only these derived files are committed:

| File                                              | What                                                                              |
| ------------------------------------------------- | --------------------------------------------------------------------------------- |
| `generated/portrait.json`                         | the 20/36/64-column level grids, run-length encoded (`[count, level, …]`)         |
| `generated/portrait-ascii.json`, `.txt`           | the ASCII portrait at 48 and 24 columns                                           |
| `public/media/portrait/photo-{1x,2x}.{avif,webp}` | the real photo for the reveal: 240 × 300 and 480 × 600, ≤ 60 KB each, no metadata |
| `public/media/portrait/pixel-64.png`              | the 64-column grid as squares (no-JS fallback and social card)                    |

`.portrait/` (git-ignored) gets `mask.png`, `preview-{20,36,64}.png` and the narrow ASCII. Look at these before
committing.

## How it works (`lib/portrait/build.ts`)

1. **Mask.** The background is flood-filled from the top, left and right edges only.
   - A plain "near white = background" cut also deletes the white shirt, which reaches the bottom edge. It kept only 34 % of the shirt; the flood fill keeps all of it.
   - A small morphological close fills pinholes. The largest region is kept.
2. **Crop.**
   - Head and shoulders at 4:5, centred on the face. The head's top and width come from the mask.
   - The 20-column avatar uses a square head-only crop.
3. **Tones.**
   - The 2nd–98th percentile stretch alone leaves the face flat (all levels 2–3, no eyes).
   - Each cell's tone is therefore ranked among the person's tones (equalised).
   - Small dark features (brows, eyes, mouth, beard) are pushed darker by a difference of two blurs.
   - A light 4 × 4 ordered dither breaks up flat areas.
   - Tones are sampled 3 px inside the mask. The person's edge pixels are part wall, and counting them drew a bright speckled halo around the hair.
4. **Levels.** The person uses levels 1–4 and the background 0, so dark hair and the navy blazer still read
   against the empty grid.

**Settings**

| Flag                           | Default | What it does                             |
| ------------------------------ | ------- | ---------------------------------------- |
| `--tol`                        | 38      | how far from white the background may be |
| `--equalize`                   | 1       | 0 = plain stretch, 1 = fully ranked      |
| `--edge`                       | 1       | strength of the feature pass             |
| `--dither`                     | 0.7     | ordered dither strength                  |
| `--crop x,y,w`, `--head x,y,w` | auto    | override the crops, in source pixels     |

## Drawing it (`lib/portrait/canvas.ts`, `components/portrait/`)

**Crisp squares**

- The squares sit on whole device pixels. The grid takes the largest integer pitch that fits its box, with a 1 px gap once a square is at least 2 px wide, so it stays crisp at every zoom level.
- Each level is one path and one fill per frame.

**Why a canvas, not SVG squares**

- 5,120 `<rect>`s would add about 25 KB to the HTML, and every byte before the first paint counts.
- A canvas adds nothing to the HTML and is never a Largest Contentful Paint candidate.
- The flip animation and the intro need per-square control anyway.

**The photo reveal**

- The photo (5–18 KB) is fetched once the page is idle, or on first hover or focus when Save-Data is on, and drawn **into the canvas**, so it can never become a late LCP image.
- The squares flip away from the middle of the face out, in steps, over 560 ms, and close again from the edges in. It is one clock run forwards or backwards, so leaving half-way reverses from where it is.
- Under reduced motion the photo swaps in at once.

**Accessibility**

- The hero's portrait is a `<button aria-pressed>` named "Vishal B G, show photo".
- The canvas inside is `role="img"`, labelled "Vishal B G".

**Tests**

- `tests/unit/portrait.test.ts`: RLE, segmentation with a white-shirt fixture, crops, levels, ASCII, the committed files.
- `tests/e2e/v5-portrait.spec.ts`: the card, the reveal, the terminal, GRID and Contact.
