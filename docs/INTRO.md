# The opening sequence

A cold visit to the home page opens with a boot log, the real contribution year falling into place, Vishal's
portrait built from those squares, GRID's face, and a hand-over to the hero. It should feel like a system starting, not a
loading screen. Nothing on the page waits for it, and any input skips it.

## The beats

| Desktop (phone), ms   | Beat      | What you see                                                                                                                                                                                                     |
| --------------------- | --------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| 0–800 (0–700)         | Boot      | The boot log types, one line every 120 ms: `booting vishal-bg…`, the project count, the first live product's status (`live · 182 ms` from `/api/status`, or `checking…`), the contribution total, `waking GRID…` |
| 800–2200 (700–1800)   | Rain      | The real year (53 weeks × 7 days, real levels) falls in column by column, oldest week first. The counter under it ticks up to the total                                                                          |
| 2200–3600 (1800–3000) | "Hi"      | Every portrait square takes off from a contribution square (a fixed hash, so every run is the same) and lands as the 64-column portrait (36 on a phone). `Hi, I'm Vishal.` types under it                        |
| 3600–4600 (3000–3900) | "GRID"    | The squares flip in steps: half go dark, the rest re-level into GRID's 5 × 5 face, drawn big on the same grid. The face blinks once. `…and I'm GRID, his AI.` types                                              |
| 4600–5600 (3900–4800) | Hand-over | The face shrinks and flies to its home (the Omnibar pill's face; the dock's GRID button on a phone). The cover dissolves from the middle out, showing the hero that was painted underneath all along             |
| after                 | Greeting  | GRID's one-time bubble by its home, with **Ask GRID** and **Take the tour** (after a full intro only)                                                                                                            |

**Short version** (a new session within 30 days of a full intro): 0–350 ms the portrait flips in, 350–650 ms it flips
into GRID's face, 650–1000 ms the face flies home and the cover dissolves. No boot log, no text, no greeting.

The intro prints **exactly** what the page prints. The boot log, the counter and the rain are server-rendered from the
same data as the Activity section (`getGithubData()`), formatted the same way (`2,164`), and an e2e test compares them.
The status line is only ever filled from a real answer.

## When it plays

The head script (`lib/intro/script.ts`) decides before the first paint and sets `html[data-intro]`:

| Situation                                                                                           | `data-intro`                        |
| --------------------------------------------------------------------------------------------------- | ----------------------------------- |
| Not `/`, a `#hash`, `?nointro`, `?tour`, `?c=` (personal company link), `?chat=`, or reduced motion | `skip`                              |
| "Replay intro" asked for it                                                                         | `play`, marked `data-intro-replay`  |
| Save-Data, a 2G connection, or an intro already shown this session (`sessionStorage intro:v2`)      | `skip`                              |
| No full intro in the last 30 days (`localStorage intro:seen`)                                       | `play` (full), and remembers now    |
| A full intro within 30 days                                                                         | `short`                             |
| localStorage blocked                                                                                | `short` (never 5.6 s on every load) |

Then `done` when skipped and `ended` when it finished by itself.

## How it is built

| Piece    | File                                                     | Notes                                                                                                                                                                                                                                                                                                                                                                        |
| -------- | -------------------------------------------------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Decision | `lib/intro/script.ts`                                    | An inline `<head>` script (≤ 2,000 characters; it ships twice, in the head and in the flight data). Sets `data-intro`, arms the skip listeners and the end timers, injects the engine, and on a full intro starts the `/api/status` request that the boot log and the page's badges share (`lib/status/store.ts`). Its exact text runs in `tests/unit/intro-script.test.ts`. |
| Stage    | `components/intro/IntroOverlay.tsx` + `styles/intro.css` | Server-rendered: the boot log, the counter, the two lines, the CSS fallback face, the Skip button and the canvas host with the year's levels (`data-levels`, 371 digits). Beat 1 and all text are CSS (a page-coloured mask slides off in `steps()`: transform only).                                                                                                        |
| Engine   | `lib/intro/engine/*` → `public/intro/`                   | Beats 2–5 on one canvas. Bundled by `scripts/build-intro.mts` (esbuild, before `next build` / `next dev`; `public/intro/` is git-ignored), 7 KB gz in all, budgeted at 9 KB by `pnpm check:bundle`. The 36/64-column portrait grids are baked in.                                                                                                                            |
| Timeline | `lib/intro/engine/timeline.ts`                           | Pure: `drawFrame` paints the frame at `t` ms after the first paint. The same code runs in the worker, on the main thread and under the test hook.                                                                                                                                                                                                                            |
| Enhancer | `components/intro/IntroEnhancer.tsx` (lazy)              | Analytics, the greeting and the sound. Loaded per run by `IntroLoader`.                                                                                                                                                                                                                                                                                                      |
| Replay   | `lib/intro/replay.ts`                                    | "Replay intro" in the palette, `intro` in the terminal, or the footer link. On `/` it replays in place; elsewhere it goes home and plays there.                                                                                                                                                                                                                              |

**Why a module injected by the head script, not a React chunk:** on a mid-range phone the home bundle hydrates at about
1.5–2.5 s, too late for beat 2 at 0.8 s. The engine arrives in a few hundred ms.

**Why one canvas:** 5,120 squares as DOM would be thousands of style recalculations or layers per frame. One canvas is
one layer, needs no layout and is never an LCP candidate. Each frame is at most six batched fills.

**Why a worker:** hydration blocks the main thread right when beats 2 and 3 run. With `OffscreenCanvas` the worker keeps
drawing through it. Without it, the same renderer runs on the main thread.

**Time:** every frame is computed from the head script's first-paint clock (`t0`), so a late engine, a busy main thread
or the worker all draw the same frame at the same moment, and the end never moves. An engine that joins late (up to
1.4 s) shortens the rain instead.

**Hydration:** the engine changes the page before React hydrates it, so nothing it touches may look like a hydration
mismatch (React would re-render the whole page and wipe `data-intro`). Its canvas lives in an element React does not
hydrate into, the counter and status texts suppress the mismatch check, and its CSS variables sit on `<html>`.

## Skipping and safety

- **Skip:** any click, tap, key, wheel or scroll, or the **Skip intro** button (a real, focusable button, 44 px, bottom
  right; above the dock on a phone). The overlay is gone in ≤ 150 ms. The hero underneath works from the first frame.
- **Never stuck:**
  - The overlay only exists under `play` / `short` (opt-in). With JavaScript off, a script error, an inner page or
    reduced motion, there is nothing to remove.
  - The engine takes the stage (`html[data-intro-fx]`) only once its first frame is on screen, and only before 1.4 s
    (0.4 s for the short one). If it is blocked, fails or is late, the last boot line holds `waking GRID…` until 1.4 s,
    then a compact CSS path plays: GRID's face assembles, the two lines type, the face flies home, all gone by 3.4 s
    (3.0 s on a phone). The head script ends the intro at the same moment.
  - CSS removes the overlay and the cover by itself whatever happens: 6.2 s (5.4 s) with the engine, 3.4 s (3.0 s)
    without, 1.6 s for the short one.
  - If the engine fails mid-run it ends the intro at once rather than leave a frozen frame.
- **Hand-over:** the hero's terminal (`ship --all`) and the H1's cursor are paused while the intro plays and start when
  it ends or is skipped, however long it ran. When it ends, focus moves to the hero's title (unless the visitor had
  already moved it). The nav's own "booting vishalbg…" line stays quiet on a load where the intro played.
- **Accessibility:** the decoration is `aria-hidden`; the Skip button is real. The greeting is a polite `role="status"`
  with real buttons and Esc.
- **Sound:** only if sound is on **and** there was a gesture on this page, so in practice on a replay: a soft tick per
  boot line and a chime on "Hi".
- **CSP:** the engine is `script-src 'self'` and its worker `worker-src 'self'`. An e2e test checks that no
  `securitypolicyviolation` fires while it plays.

## Analytics (no personal data)

| Event             | Props                                                 |
| ----------------- | ----------------------------------------------------- |
| `intro_played`    | `kind` (full, short), `engine` (worker, main, css)    |
| `intro_replay`    | (instead of `intro_played` for a replay)              |
| `intro_skipped`   | `kind`, `beat` (boot, rain, hi, grid, handover), `ms` |
| `intro_completed` | `kind`                                                |

## Performance

The hero's text is server-rendered and painted under the overlay, so it is still the LCP element and LCP does not move.
Local Lighthouse, mobile, production build, 5 separate cold runs (each a true first visit, so the full intro plays):

| Build                          | Performance (median) | LCP      | Speed Index |
| ------------------------------ | -------------------- | -------- | ----------- |
| V5 Phase 2, full intro playing | 0.94                 | 3,065 ms | 1.5–5.9 s   |

Speed Index varies most: it depends on whether Lighthouse's capture outlasts the intro. CI asserts performance ≥ 0.90 on
the home page (the rest ≥ 0.95) and ≥ 0.95 on a case study (`lighthouserc.json`). The intro never detects Lighthouse.

## Test hook

`window.__intro.seek(ms)` freezes the whole sequence, canvas and CSS, at an exact time. The visual baselines use it for
one frame per beat (`tests/visual/v4.spec.ts`).

## Turning it off

- **For one visit:** add `?nointro` to the URL.
- **For good:** remove `<IntroOverlay />` and `<IntroLoader />` from `app/page.tsx`. The head script then injects an
  engine that finds no stage and stops, and the CSS has nothing to show; remove the script from `app/layout.tsx` too.
- **Tests:** e2e tests start with the intro already seen (`tests/e2e/fixtures.ts`). The intro's own spec opts in with
  `test.use({ intro: true })`.
