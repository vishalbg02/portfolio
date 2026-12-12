# Visual overhaul: upgrade notes

Branch `visual-overhaul`, one commit per phase. Every phase passes `pnpm lint`, `pnpm typecheck`, `pnpm test` and
`pnpm build` before it is committed.

## Baseline (main @ 72188dc, before this work)

| Measure                       | Value                                                 |
| ----------------------------- | ----------------------------------------------------- |
| Home initial JS (gzip)        | 164.3 KB (budget 170 KB)                              |
| Production Lighthouse, mobile | 0.94 / 1 / 1 / 1 (perf / a11y / best practices / SEO) |
| Intro                         | 5.6 s desktop, 4.8 s phone                            |

## Phase 0: fixes and foundations

### Fixed

- **No visible "Loading…" anywhere.** The stack map, activity calendar, contact form and GRID chat now show skeletons
  shaped like the real thing (form fields with their labels, the 53 × 7 calendar grid, stack chips, chat bubbles and
  the composer). The same skeleton is the `dynamic()` loading fallback, so the gap between "near" and "chunk arrived"
  never renders empty. Each island's code starts downloading on the visitor's first scroll, touch or key press
  (idle-time, never during the Lighthouse run), and mounts 2,600 px before it reaches the viewport.
- **Clock.** `--:-- -- IST` is gone: until the client knows the time, a shimmer of the same width holds the place.
- **Golden Verdict role** reads "Freelance Full-Stack Developer" in Experience, Work, the case study and the résumé.
  GRID's embeddings were regenerated for the new wording.
- **GRID greeting** after the intro now waits for the visitor to sit idle for 7 s, never appears once they have
  scrolled past half the hero, and still shows only once per session.
- **Share previews.** Every project already had its own Open Graph image; they now use the new palette.

### New design system

- **Palette** (`styles/tokens.css`): near-black base `#05070a`, acid-green `#b4ff39` → cyan `#2ee6ff` accent gradient,
  per-project accents (Golden Verdict amber, Talnio coral, LanSymphony indigo, Virtual Tour violet) and a
  `--scene-accent` pair that follows the section in view. A "Paper" day theme and a hidden "Phosphor" theme share
  the same token names.
- **Type**: Space Grotesk (variable, via `next/font`) for display headings, Geist for body, Geist Mono for terminal
  details. Chapter titles use a fluid display size, rise in through a mask, and gain weight as they scroll in
  (variable-font axis, CSS scroll timeline).
- **Motion tokens**: one cinematic curve (`--ease-cine`), one spring, five durations and one stagger.
- **Gradients** were banned outright in V3–V5. They are now allowed only in the token and cinema files
  (`scripts/check-no-gradients.ts` became an allow-list), so they stay deliberate.

### The cinematic layer (`components/cinema`, `lib/cinema`, `styles/cinema.css`)

- **Living background.** A WebGL fragment shader (flowing aurora plus a faint pixel grid) behind the page, rendered
  at 22–40 % resolution and capped at 20–30 fps. It fades its colours toward the section in view, leans toward the
  cursor and pauses when the tab is hidden. It is skipped on Save-Data or when WebGL is unavailable, and the CSS
  gradient backdrop underneath is the fallback. Under reduced motion it draws one still frame.
- **One light source.** The cursor lights a soft spotlight on the grid lines behind the page and an edge highlight on
  any element marked `data-lit`. On touch screens a slow drifting light stands in.
- **Scroll as camera.** CSS scroll-driven timelines (no JS) handle depth parallax (`data-depth`), camera tilt on exit
  (`data-camera`), font-weight change (`data-weight`) and outline-to-fill text. A top progress bar uses the scroll
  timeline too.
- **Signature reveals.** `data-reveal="wipe | rise | focus | tilt | iris"`: clip-path wipes, mask rises, blur-to-sharp
  focus pulls. Anything already on screen when the layer arms is shown at once, so nothing flashes.
- **Tactile.** `data-tilt` gives any card a 3D tilt with moving glare.
- **Smooth scroll.** Lenis, loaded on idle, fine pointers only, never under reduced motion. Dialogs, code blocks and
  text areas keep native scroll.
- **Film grain and glass**: a static SVG noise layer and a `glass` utility that falls back to solid panels under
  reduced transparency.
- **Section anchors** update the URL as you scroll (`#work`, `#experience` …) and clear it at the top.
- **Settings popover** (nav): theme, motion (System / Calm / Full), sound, solid panels, higher contrast and seasonal
  touches. Choices live in this browser only and apply before the first paint (a 0.6 KB head script). The panel's
  code loads only when it opens.

### Numbers

| Measure                | Before   | After Phase 0                                                                           |
| ---------------------- | -------- | --------------------------------------------------------------------------------------- |
| Home initial JS (gzip) | 164.3 KB | 165.9 KB                                                                                |
| New lazy chunks        | none     | cinema host, aurora, Lenis (1.3.30) and the settings panel, all after idle or on demand |

### New dependency

- `lenis` 1.3.30: smooth scrolling with native-scroll fallback. Loaded on idle and only on desktop pointers.

GSAP and React Three Fiber were left out on purpose. They would cost about 40 KB and 150 KB gzip respectively, and
the home page already sits close to its 170 KB budget. Scroll work uses CSS scroll timelines, IntersectionObserver and
the `motion` package the site already ships. The background, particles and 3D use raw WebGL and canvas.

## Placeholders you need to fill in

Tracked as the phases add them (see the end of this file).
