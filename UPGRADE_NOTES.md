# Visual overhaul: upgrade notes

Branch `visual-overhaul`, one commit per phase. Every phase passes `pnpm lint`, `pnpm typecheck`, `pnpm test` and
`pnpm build` before it is committed.

## Baseline (main @ 72188dc, before this work)

| Measure                       | Value                                                 |
| ----------------------------- | ----------------------------------------------------- |
| Home initial JS (gzip)        | 164.3 KB (budget 170 KB)                              |
| Production Lighthouse, mobile | 0.94 / 1 / 1 / 1 (perf / a11y / best practices / SEO) |
| Intro                         | 5.6 s desktop, 4.8 s phone                            |

## Colour direction: calm, one accent

The first draft of Phase 0 used an acid-green to cyan gradient, a WebGL aurora and per-section colour. That direction
was dropped. The impact now comes from layout, type, motion, depth and craft. The palette stays close to the original
site: dark base, one restrained green.

### Final palette tokens (`styles/tokens.css`)

| Token          | Night (default)       | Paper (day)           | Use                                              |
| -------------- | --------------------- | --------------------- | ------------------------------------------------ |
| `--bg`         | `#0d1117`             | `#f5f2eb`             | page                                             |
| `--surface`    | `#151a21`             | `#fbf9f5`             | cards, panels                                    |
| `--surface-2`  | `#1b2129`             | `#efebe2`             | raised step                                      |
| `--surface-3`  | `#222932`             | `#e6e0d4`             | pressed, hover                                   |
| `--border`     | `#2d333b`             | `#d8d1c4`             | hairlines                                        |
| `--border-2`   | `#3b424b`             | `#c3baa9`             | stronger hairlines                               |
| `--text`       | `#e3e9ef`             | `#1c1b18`             | body text (never pure white)                     |
| `--muted`      | `#8b949e`             | `#5a554c`             | secondary text                                   |
| `--subtle`     | `#6e7681`             | `#8a8374`             | decorative only, never body text                 |
| `--accent`     | `#45ad5c`             | `#2a753d`             | links, status dots, primary buttons, focus rings |
| `--accent-ink` | `#0d1117`             | `#fbf9f5`             | text on accent                                   |
| `--danger`     | `#d9625b`             | `#a8362f`             | errors, hazards                                  |
| `--warning`    | `#c39233`             | `#7d5a12`             | warnings                                         |
| `--grid-0…4`   | `#161b22` → `#45ad5c` | `#e6e0d4` → `#2c7a3f` | single-hue activity scale                        |

Per-project tints, used only on tiny details (index number, a 2 px rule, chip borders): Golden Verdict `#b4a27c`,
Talnio `#b38c80`, LanSymphony `#8296b2`, Virtual Tour `#9d91b3` (darker equivalents in Paper).

Shadows are neutral: a soft black drop (`--shadow-soft`, `--px-shadow`) plus a 1 px inset highlight. No coloured
shadow, glow or bloom anywhere.

### Contrast (WCAG 2.x)

| Pair                         | Night              | Paper              |
| ---------------------------- | ------------------ | ------------------ |
| text on bg / surface / s-2   | 15.5 / 14.3 / 13.3 | 15.4 / 16.4 / 14.5 |
| muted on bg / surface / s-2  | 6.2 / 5.7 / 5.3    | 6.6 / 7.0 / 6.2    |
| accent on bg / surface / s-2 | 6.7 / 6.2 / 5.7    | 5.1 / 5.4 / 4.8    |
| text on accent button        | 6.7                | 5.4                |
| danger on bg                 | 5.3                | 5.8                |

All text pairs pass 4.5:1. `--subtle` (3.5–4.1) is held to the 3:1 UI threshold and is not used for text.

### Removed in the audit

- All gradients: the accent gradient, gradient text, gradient borders and buttons, the backdrop gradient, the
  skeleton shimmer gradient, marquee edge fades and the tilt glare.
- The WebGL aurora background (`lib/cinema/aurora.ts`) and the per-section colour grading (`lib/cinema/scenes.ts`).
- Time-of-day hue shifts and the seasonal accents (including the settings toggle).
- Coloured glows: the cursor spotlight is now neutral white at low opacity, the pulse dots and the rail pulse are
  opacity/scale pulses, and the scroll progress bar is a solid accent line.
- The second brand colour (`--accent-2`) and `--scene-accent`.
- The hidden "Phosphor" theme. The hidden theme is now "Ink", a monochrome variant.
- Saturated colours in the OG images, favicon, manifest and email templates.

### Functional gradients that remain (reported as required)

All three are alpha masks in `styles/cinema.css` (black to transparent), not colours:

- `--light-mask`: brightens the dot grid behind the page within 260 px of the cursor.
- `--lit-mask`: limits the 1 px edge highlight on `[data-edge]` cards to the area near the cursor.
- `--lens-mask`: the hero lens, a soft 84 px circle of the clear photo around the cursor in pixel mode.

`pnpm check:gradients` fails the build on any other `gradient(`, SVG gradient or Tailwind gradient class.

### Decisions for you to confirm

- The accent is softened from GitHub's `#3fb950` to `#45ad5c` so it reads calmer on large buttons. Say if you want
  the original back.
- `--link` maps to the accent. Links are also underlined, so colour is never the only cue.
- The hidden theme is "Ink" (monochrome, unlocked after 4 achievements) instead of a coloured one.
- `html[data-tod]` (morning/day/evening/night) is still set, but only GRID's greeting reads it. Nothing changes hue.
- The project tints are my picks: muted, desaturated versions of each product's own colour.
- The two existing games (Snake, Cosmo Strike) and the canvas fallbacks used GitHub's bright greens and red; they now
  use the calm accent, grid scale and danger tokens. The games get a full pass in Phase 6.

## Phase 0: fixes and foundations

### Fixed

- **No visible "Loading…" anywhere.** The stack map, activity calendar, contact form and GRID chat now show skeletons
  shaped like the real thing (form fields with their labels, the 53 × 7 calendar grid, stack chips, chat bubbles and
  the composer). The same skeleton is the `dynamic()` loading fallback, so the gap between "near" and "chunk arrived"
  never renders empty. Each island's code starts downloading on the visitor's first scroll, touch or key press
  (idle-time, never during the Lighthouse run), and mounts 2,600 px before it reaches the viewport.
- **Clock.** `--:-- -- IST` is gone: until the client knows the time, a skeleton of the same width holds the place.
- **Golden Verdict role** reads "Freelance Full-Stack Developer" in Experience, Work, the case study and the résumé.
  GRID's embeddings were regenerated for the new wording.
- **GRID greeting** after the intro now waits for the visitor to sit idle for 7 s, never appears once they have
  scrolled past half the hero, and still shows only once per session.
- **Share previews.** Every project already had its own Open Graph image; they now use the calm palette.

### Design system

- **Type**: Space Grotesk (variable, via `next/font`) for display headings, Geist for body, Geist Mono for terminal
  details. Chapter titles use a fluid display size, rise in through a mask, and gain weight as they scroll in
  (variable-font axis, CSS scroll timeline).
- **Motion tokens**: one cinematic curve (`--ease-cine`), one spring, five durations and one stagger.
- **Themes**: Night (default), Paper (warm off-white, accent darkened), hidden Ink. All share the same token names.

### The cinematic layer (`components/cinema`, `styles/cinema.css`)

- **Quiet background.** A solid base, a faint dot grid and film grain at 3.5 % opacity. Near the cursor the grid
  brightens slightly (neutral white). On touch screens a slow drifting light stands in.
- **Edge light.** Elements marked `data-edge` get a 1 px neutral highlight on the edge nearest the cursor.
- **Scroll as camera.** CSS scroll-driven timelines (no JS) handle depth parallax (`data-depth`), camera tilt on exit
  (`data-camera`), font-weight change (`data-weight`) and outline-to-fill text. A thin top progress line uses the
  scroll timeline too.
- **Signature reveals.** `data-reveal="wipe | rise | focus | tilt | iris"`: clip-path wipes, mask rises, blur-to-sharp
  focus pulls. Anything already on screen when the layer arms is shown at once, so nothing flashes.
- **Tactile.** `data-tilt` gives any card a small 3D tilt.
- **Smooth scroll.** Lenis, loaded on idle, fine pointers only, never under reduced motion. Dialogs, code blocks and
  text areas keep native scroll.
- **Glass** utility that falls back to solid panels under reduced transparency.
- **Section anchors** update the URL as you scroll (`#work`, `#experience` …) and clear it at the top.
- **Settings popover** (nav): theme, motion (System / Calm / Full), sound, solid panels and higher contrast. Choices
  live in this browser only and apply before the first paint (a small head script). The panel's code loads only when
  it opens.

### New dependency

- `lenis` 1.3.30: smooth scrolling with native-scroll fallback. Loaded on idle and only on desktop pointers.

GSAP and React Three Fiber were left out on purpose. They would cost about 40 KB and 150 KB gzip respectively, and
the home page already sits close to its 170 KB budget. Scroll work uses CSS scroll timelines, IntersectionObserver and
the `motion` package the site already ships. Particles use canvas 2D.

## Phase 1: hero

- **Name as the headline.** "Vishal B G" set in display type up to 8.5 rem, with a blinking block cursor. After the
  intro the letters resolve from a brief character scramble. Screen readers get the plain name.
- **Pixel portrait field.** The real photo sits in a framed card. A canvas of off-white pixels (a few early ones in
  the accent) assembles into the pixel-art version of the portrait once per session, then releases. Pixels move away
  from the cursor and spring back. Clicking the portrait toggles photo and pixel mode. Capped at 1,700 pixels on
  desktop and 1,150 on phones, paused off screen, skipped under reduced motion (the static pixel image remains).
- **Live status terminal** (`status --live`): uptime badge for each live product, the last commit and the last
  deploy, all from data the site already collects. Nothing invented.
- **Availability pill** with the local time in Bengaluru.
- **"I'm here to" chooser**: hire → `/recruiter`, read the code → `/work`, explore → GRID (switches to the arcade
  once it exists in Phase 6).
- **Lens reveal.** In pixel mode the clear photo shows through a soft circle that follows the cursor (it replaces
  the old hover squares). Fixes the reported bug where hovering the photo left an empty frame: the field now draws
  through a transparent frame instead of behind an opaque one.
- **Touch.** A tap in the hero pushes the pixels away from the finger for a moment; the page-wide tap ripple stays
  out of the hero so each tap gets one answer.
- **Calm on the CPU.** The field sleeps once its pixels settle and wakes on pointer, tap, toggle, resize or when it
  scrolls back into view; the cursor light only paints when the pointer or scroll moves (the slow drift on touch
  screens is the one continuous loop). The field's code loads 0.7 s after the intro ends, never during its fade.
- **Intro under 4 s**: 3.8 s desktop, 3.5 s phone (was 5.6 s and 4.8 s). "Skip intro" stays visible throughout.
- **Header.** Chapter titles set on one line (60 px max) so the home page stays within its 11,000 px rhythm budget.
  "Recruiter mode" shows in the header from 1280 px (it wrapped to two lines and overflowed at 1024); below that it
  is in the footer and the mobile menu.
- Removed: the whoami card, the ship console and the cursor trail canvas from the earlier hero.

### Verification

- Type check, lint (including the gradient guard), 1,114 unit tests and the production build pass.
- E2E: see the numbers below. Five intro "skip in ≤ 150 ms" timing tests fail on this Mac's headless Chromium (no
  GPU, software compositing) for both this branch and the live site on `main` (450–650 ms). In a real browser the
  skip measures 135 ms. CI runs them on Linux with its own 300 ms bound.
- Visual baselines for the hero (`tests/visual/v4.spec.ts`: portrait frame and pixel field) must be regenerated on
  Linux CI; the old whoami baselines were deleted.

### Numbers

| Measure                | Before   | Phase 0  | Phase 1  | Cursor core | Phase 2  |
| ---------------------- | -------- | -------- | -------- | ----------- | -------- |
| Home initial JS (gzip) | 164.3 KB | 165.9 KB | 166.9 KB | 167.0 KB    | 167.0 KB |
| Cursor chunk (gzip)    | 2.1 KB   | 2.1 KB   | 2.1 KB   | 4.0 KB      | 4.0 KB   |

## Cursor: the core system

The bracket cursor is replaced by one cursor system (full reference: `docs/CURSOR.md`).

- **Architecture.** One provider (`CursorHost`), the one passive pointer listener and one rAF loop it already had
  (`lib/pointer/loop.ts`, now with frame tickers so the spring can settle after the pointer stops), transforms and CSS
  variables only, no React state per move, no layout reads per frame. Three separate layers: the state machine
  (`lib/cursor/machine.ts`), the physics (`lib/cursor/physics.ts`) and the DOM (`components/cursor/SiteCursor.tsx`,
  `styles/cursor.css`). Paused in hidden tabs.
- **Look.** A 6 px dot and a 1 px ring on a spring, `--text` coloured (off-white at night, dark neutral by day),
  stretching up to 35 % along fast moves. No glow, no colour.
- **States.** Default, link (arrow), button (the ring wraps it and leans with the magnet), text (a bar the height of
  the line), drag (label, and a looser spring while held), play, copy → Copied, disabled (dashed), busy (spinning
  arc), pressed (dip and ripple), hold (an arc fills), idle breathing.
- **Safety.** Mounted only on `(hover: hover) and (pointer: fine)`; the system cursor is hidden only after the site
  cursor has drawn; text fields, `select`, iframes, selected text and `data-cursor-hide` get the system cursor;
  focus rings untouched; reduced motion gets a plain dot; forced colours get the system cursor; it lives in the top
  layer with `pointer-events: none`, so it sits above dialogs and popovers.
- **Settings.** Settings → Pointer: Standard / Minimal dot / Native, plus the palette and `cursor standard | minimal
| native` in the terminal. Earlier `signature` / `classic` choices carry over.
- **Unified.** The hero's separate `Magnetic` wrapper and its own pointer listeners are gone: the hero buttons use
  `data-cursor-magnetic`. The dead hero section effect (`components/fx/hero.ts`, for a portrait that no longer
  exists) is removed. Every old `data-cursor="open | ask"` is now an explicit `data-cursor-label`.
- **Layout shift.** The cursor moves and resizes without moving any box's position (centring by `translate`), so it
  adds nothing to CLS. The same check found the activity calendar's day tooltip shifting layout on every hover (it
  was placed with `left`/`top`); it now moves by `transform`.

### Cursor API

```html
<div data-cursor="drag">…</div>
<!-- link | button | text | drag | play | copy -->
<a href="/work/x" data-cursor-label="Open">…</a>
<!-- a label, with or without data-cursor -->
<a href="/#work" data-cursor-magnetic>View work</a>
<!-- leans up to 6 px toward the pointer -->
<div data-cursor-hide>…</div>
<!-- the system cursor inside -->
<div data-cursor-hold="logo">…</div>
<!-- hold 0.7 s, then `cursor:hold` bubbles -->
```

```tsx
const cursor = useCursor(); // lib/cursor/signal.ts
cursor.flash("Copied ✓"); // a label for 1.2 s wherever the pointer is
```

### Measured

- **Size.** 4.0 KB gz, lazy, fetched only for fine pointers. It has its own 4.5 KB budget in `check:bundle` (the 3 KB
  budget of the other pointer pieces was set for the bracket cursor, which had no spring, magnet, labels or ripple).
- **Frame cost.** 0.33–0.37 ms of script per frame while the pointer sweeps the page, measured with Chrome's sampling
  profiler (time in the cursor's chunk ÷ frames, headless Chromium without a GPU; `tests/e2e/cursor.spec.ts`). The
  loop stops once the ring settles and in hidden tabs.
- **Tests.** 25 cursor unit tests; the Playwright cursor spec covers fine-pointer-only mounting, the system cursor
  over inputs, `select`, iframes and selected text, reduced motion, no ghost at the top-left, popovers, settings and
  the frame cost.

### Fixed on the way (both were already failing on the Phase 1 commit)

- **In-page links under Lenis.** A click on a table-of-contents link straight after a scroll could land short of the
  heading (Lenis had not yet seen the last scroll). Lenis now re-reads the scroll position before it handles a link.
- **The hero field's clock.** It mixed the frame timestamp with `performance.now()`; where the two drift apart (the
  test clock), it never settled and kept drawing. It now uses one clock.

### Still to come (with their phases)

The Work moments shipped in Phase 2 and the Experience, Stack and Activity moments in Phase 3 (below). The other
per-section moments (GRID, contact, arcade, labs) and the surprises
(collectible styles, the `/` hint, section name flash, the logo hold egg, scroll elongation) ship with their phases.
Touch keeps the tap ripple; drag inertia and drifting light come with the sections that have them.

## Phase 2: Work

### What changed

- **A typed project schema with two tiers** (`lib/content/profile-schema.ts`). `projects` are the featured ones, each
  with a scene, a case study and an architecture graph. `alsoBuilt` is a lighter card: name, context, period, badge,
  stack, summary, live link if any, and the public repository (required). Slugs are unique across both tiers.
- **Metrics that show only once they are filled.** Every project has `metrics: { label, value, ask }[]`. A `null` value
  is a placeholder: it renders nothing anywhere (cards, case studies, GRID, JSON-LD); `ask` says where the number comes
  from. `filledMetrics()` is the only way the UI reads them.
- **Global Fire Harmonization is the second featured project** (NASA Space Apps Challenge 2026, team of 3, Vishal as
  project lead). Every fact comes from its public README, and so do the screenshots: four real captures from
  `docs/figures/screenshots/` in its repository, processed by `pnpm media` like the others. Its scene, case study (with
  a real excerpt of `pipeline/harmonize.py`, labelled "from the project"), architecture graph, code-drawn sketch,
  social card and GRID passages are new. There is no public deployment, so the gallery is titled "Screenshots of the
  running app, from its repository" and the demo says it runs locally.
- **Also built:** SurakshaAI (live), the Multi-Mode AI Agent (Innovation Sprint 2026, 2nd place), KSP CrimeMind AI (in
  progress) and ZeroConnect Workspace (a separate codebase from LanSymphony's ZeroConnect). On the home page they are one
  line of links under the showcase, next to "All 9 projects", each to its card on `/work` (`/work#suraksha-ai`).
- **The Projects page (`/work`)** has search, a technology filter, Featured / Also built, and Newest first. The state
  lives in the URL (`/work?tier=also&sort=newest`), so a filtered view can be shared, and the page is complete without
  JavaScript (the filters hide themselves with `@media (scripting: none)`).
- **Search and SEO:** every also-built project is in the command palette; `/work` carries an `ItemList` of all nine
  projects in JSON-LD; the new case study is in the sitemap with its own Open Graph image from its real capture.
- **GRID** knows the new project and the also-built tier: new passages, filled metrics in the project passages, the
  router recognises "fire harmonization", "Space Apps", "MODIS" and "VIIRS", and the terminal has `open fire`. The
  embeddings were rebuilt (65 passages, all with vectors).
- **The home page keeps its length.** The pinned showcase now has a fixed scroll length (one screen, then 165 % of a
  screen shared by the other projects), so the fifth project made the page no longer; each later project gets 41 % of
  a screen of scroll instead of 55 %. With the one-line "Also built", the home page is 10,974 px at 1440 × 900 with
  every island loaded, inside the 11,000 px budget it has held since V4. A row of four cards was tried first and took
  it to 11,926 px.
- **Fixed:** the case-study header could grow wider than a 360 px screen when a frame's address was long.
- **Fixed in GRID's search:** "Where did he study?" started matching the new case study ("did fire activity really
  change") and the ZeroConnect card ("study groups") ahead of his education. "did" is now a stop word, and "case
  study" and "study group" count as single terms, so the answer comes from the education and status passages again.
- **Fixed:** the `/work` search box and selects were 40 px tall; they are 44 px, like every other tap target.

### Work cursor moments

- **Labels:** Open on captures and galleries, Launch (the play disc) on "Launch live site", Try on "Try it live" and on
  live links of the also-built cards, Drag on LanSymphony's peers, "Send a packet" on its empty space.
- **Mockup tilt and parallax** (`data-cursor-tilt`, `components/cursor/WorkTilt.tsx`): a frame leans up to 3.5° toward
  the pointer on a spring, its nearest edge picks up a 1.5 px neutral line (an inset shadow in the text colour at 30%,
  no blur, no colour), and the dot grid behind it shifts up to 6 px the other way. It runs on the shared pointer loop,
  only for a mouse, only without reduced motion, and never on the diagram frames (LanSymphony's drag area keeps its
  coordinates).
- **LanSymphony:** fling a peer and it glides on with friction, bouncing off the edges; a release after a pause is a
  plain drop. A click on empty space sends a packet from the nearest peer to that spot. Reduced motion: no glide, no
  packet, as before.

### Placeholders added in this phase

| Where                                    | Field               | What to put there                                    |
| ---------------------------------------- | ------------------- | ---------------------------------------------------- |
| `content/profile.ts` › Golden Verdict    | Clients served      | How many clients used it, if Golden Verdict agrees   |
| `content/profile.ts` › Global Fire Harm. | Space Apps result   | The judging result, once NASA announces it           |
| `content/profile.ts` › Talnio            | Play Store installs | The install count on the Play Store listing          |
| `content/profile.ts` › Virtual Tour      | Visitors            | Visitors from Vercel Analytics, if you track them    |
| `content/profile.ts` › KSP CrimeMind AI  | Datathon result     | The Datathon 2026 result, if there was one           |
| `content/resume.ts` › `omittedProjects`  | Fire Harmonization  | Whether it replaces a project on the one-page résumé |

### Verification

- Unit tests for the tiers, metrics, period sorting, filters, tilt, glide, release velocity and nearest peer
  (`tests/unit/profile.test.ts`, `tests/unit/work-index.test.ts`); every existing content test now covers five
  featured projects (numbers in the case study must come from `profile.ts`; scene claims must be backed by it).
- E2E: `tests/e2e/work-index.spec.ts` (filters, shared links, anchors, no empty metric, axe, 375 px, the case study,
  tilt and its reduced-motion opt-out), the LanSymphony fling and packet in `products.spec.ts`, and the showcase specs
  updated for five scenes.
- Bundle: home initial JS unchanged at 167.0 KB. Work tilt is its own 1.2 KB lazy chunk. LanSymphony's sim grew from
  under 3 KB to 3.1 KB with the fling and the packet; it has its own 3.25 KB budget and still loads only when its
  scene is near.
- The full e2e suite ran (622 tests). Everything Phase 2 touched passes. The intro skip tests (skip in ≤ 180 ms
  locally) sit at their limit on this machine: under `taskpolicy -b` (used here to keep the Mac cool) they fail on
  the previous commit too. At normal priority, the previous commit missed once in 12 runs (185 ms) and this one three
  times (193 to 197 ms), all within a frame or two of the limit. CI keeps its 300 ms bound. The Virtual Tour live
  test passes on its own and failed once when run beside other specs.

### Colour audit (start and end of the phase)

Gradient guard passes (only the three functional masks). No new colour outside the tokens: Global Fire
Harmonization's identity colour is a muted grey-teal (`#8fa6a0` night, `#4d6863` paper, the neutral in forced
colours), used only for flat dots and its sketch. The tilt edge is neutral and unblurred. No glow, neon or coloured
shadow was added.

## Phase 3: Experience, Stack, Activity

### What changed

- **Experience draws as you scroll.** The career is still the same server-rendered git graph (every role a branch
  that merges into main, the most recent branch in the accent, the rest neutral), and it is complete in the HTML. With
  motion allowed, one CSS variable (`--p`, the share of the graph that has passed 85 % of the window) draws each row's
  line, node and merge curve in turn. It only ever moves forward, and once the graph has been passed it removes itself,
  leaving plain markup. Reduced motion (the system setting or the site's own) shows it finished. A tap or click on a
  role's lane opens or closes that role's "Show details"; the text and the details are unchanged.
- **Stack is a constellation.** Skills are pills, projects and internships are larger cards, and a faint 1 px line
  joins each skill to every place it was used. The layout is a small force simulation (`lib/stack/constellation.ts`):
  seeded, deterministic, with no overlaps at any width from 900 px (unit-tested at 960, 1100 and 1168 px). It is built
  from `content/profile.ts` through the same `buildStackGroups` as before, so it cannot go out of sync. Hovering
  previews, pressing pins. A pinned project lights its skills and dims the rest; a pinned skill lights its projects and
  shows the evidence: the lines in `profile.ts` that name it, quoted as written (16 of the 27 used skills have one; the
  others show their projects only). Nodes stay neutral and turn to the accent only when lit. A Constellation / List
  toggle gives the grouped list on any desktop, and phones and tablets get the list (the accordion) only.
- **Activity opens on the skyline on a desktop.** The existing 3D Commit City is now the first view for a wide screen
  with a mouse and motion allowed. It turns slowly while it is on screen and nobody is using it, and stops under the
  pointer, during a drag, while a tower's story is open, and off screen or in a background tab. A flick keeps turning
  and slows to a stop (at most about one radian, a sixth of a turn). Phones, tablets and reduced motion open on the flat calendar, and the
  toggle is kept. The choice is remembered in this browser (`activity:view` in localStorage). Contributions, active
  days and longest streak sit above both views, and the latest activity list is unchanged. The skyline chunk still loads
  only when it is shown.
- **The "Turned the 3D city" achievement** (was "Switched to the 3D city") unlocks on the first drag, since the city
  is now the default view on a desktop.
- **Fixed:** the "Ask about this" chip in each section header was 16.5 px tall and failed axe's 24 px target size
  where the sticky header overlapped it; it is at least 24 px now.
- **Island placeholders were re-measured** (`pnpm islands --write`). On a desktop the Stack placeholder fell from
  1,315 px to 710 to 790 px, the constellation's height. Once the Activity block has loaded, the placeholder releases
  its height for either view.

### Phase 3 cursor moments

- **Experience:** moving along the graph moves a ring along the nearest lane, and a tooltip follows the pointer with
  the nearest commit's hash, role and dates (and "click to expand" while its details are closed). A click on the lane
  expands the commit's details.
- **Stack:** nodes within 150 px drift up to 10 px toward the pointer and settle back when it leaves; the lines follow
  them. Hovering a node previews its connections as thin accent lines; the cursor says Pin, then Unpin.
- **Activity:** drag orbits with inertia; a tooltip follows the pointer with the day and its count; the days within
  three cells of the pointer rise in a ripple (at most 25), the nearest highest, and settle when it leaves. The flat
  calendar keeps its own ripple.

### Verification

- Unit tests: the scroll draw (`drawProgress`), nearest commit, the constellation layout (no overlaps, in bounds,
  deterministic, height), the evidence lines (each in `profile.ts`, whole-word matches only), the magnet's pull and
  reach, and the skyline's ripple, coasting and release speed.
- E2E: the scroll draw (moves forward only, gone once passed), a tap on a lane, the Experience tooltip and marker,
  the constellation (sizes, no overlaps, a line per use, pin and dim, evidence, project pin and unpin, the list toggle,
  reduced motion, axe), the magnet and Pin / Unpin, the skyline as first view (idle turn, stops under the pointer,
  remembered choice, flick inertia, ripple, calendar for phones and reduced motion). The older Stack and calendar specs
  were updated; tests start on the calendar unless they ask for the first view (`activityView` in
  `tests/e2e/fixtures.ts`).
- Bundle: home initial JS 167.2 KB (was 167.0, budget 170). The Experience effect is 1.5 KB and the Stack effect
  1.3 KB, both lazy.
- Full e2e suite: 626 of 632 pass. The six that miss are the intro timing tests under `taskpolicy -b`, as in Phase 2;
  at normal priority 26 of the 27 intro tests pass, and the one miss is a click skip at 198 ms against the local
  180 ms bound (CI keeps 300 ms).

### Colour audit (start and end of the phase)

Gradient guard passes (only the three functional masks). The new pieces use existing tokens only: neutral lines
(`--border`), the accent for lit lines, pinned nodes and the newest branch, and the single-hue contribution scale for
the city. The Experience marker is a neutral ring with no shadow; the tooltips are flat with a 1 px border. No glow,
neon, gradient or coloured shadow was added.

## Phase 4: GRID

GRID keeps what it already did well: answers grounded in the site's own content with sources, a refusal when the
match is too weak, a full offline mode, nothing sent without the visitor pressing Send, three languages, personas,
voice input and export. The details are in `docs/GRID-AGENT.md`.

### What changed

- **It shows its work.** Every answer keeps a short trace of the real pipeline ("Matched a request, no model needed",
  or searching → found N passages → kept the best N → answered), driven by the same stage events as the "How GRID
  works" strip. A refusal reads "Nothing close enough".
- **Citations you can check.** `[n]` numbers follow the order they appear in the answer and match the chips below.
  Hovering a number or chip lights both and shows the quoted passage; a click jumps to the source and flashes it. The
  cursor says "Jump to source".
- **It decides.** "What's his best backend work?" gets one pick, one reason with a citation, and a runner-up, with
  no hedging opener. Answers no longer end with a question; the follow-up chips do that job.
- **Visual answers.** Project cards and their stack chips animate in; the architecture diagram draws itself node by
  node and edge by edge; a pasted job description becomes a fit report (requirement | evidence, Matched / Partial /
  Missing with an icon and a word) that downloads as a PDF graded again on the server.
- **Personas with kits.** Recruiter: 30-second summary, availability, fit report, tailored résumé (now with a
  before/after view of what moved). Engineer: the architecture, the key decisions, the résumé PDF bug, where to read
  his code. Tour: GRID drives the page.
- **Page actions with GRID's own pointer.** "Show me Talnio" opens Talnio on the Work stage; "take me to experience"
  scrolls there. A labelled "GRID" pointer glides to the target once it has stopped moving, pulses twice and fades.
  The tour uses it at every stop, and the visitor can interrupt the tour at any time with a scroll, a touch or a click.
- **Personality.** Face states for idle, thinking, found and couldn't find. "I don't know that one. Want to ask
  Vishal?" with a button that drafts the message for review. Slash commands: `/hire`, `/brief`, `/coffee`,
  `/roast-my-resume`, `/tour`, `/clear`, with a menu when you type `/`.
- **Tools.** A booking preview (who, how long, where, your time zone, nothing booked until you pick a time); "leave
  a message" keeps its preview and explicit Send.
- **Voice.** Spoken replies stay off until the labelled "Voice" toggle is turned on; a small waveform moves while GRID
  listens or speaks.
- **Orb and palette.** The launcher is a round orb with a slow opacity and scale pulse (no glow), and on a desktop the
  panel grows out of it. The `/` palette blurs the page behind it (a plain dim on touch screens and under reduced
  transparency) and gains "Play the X walkthrough" for every project with a stage scene.
- **While you're here.** The panel suggests one question about the section in view.
- **Ask GRID about this.** Selecting text with the mouse puts the chip next to the pointer.
- **Opt-in question insights.** A switch under the input, off by default: "Share my questions anonymously". Only the
  scrubbed question, whether it was answered and project names are counted, with nothing that identifies the visitor,
  for 90 days. Job descriptions, messages and résumés are never shared. The Privacy page has a new section on it, and
  `/grid-insights` (not indexed) shows the counts to whoever has `GRID_INSIGHTS_TOKEN`.
- **Fixed:** on phones the full-screen sheet was 20 px taller than the screen (the drag handle sat above a chat that
  was 100 % of the sheet), which hid the bottom of the footer. Live chat had the same fault.

### What you need to set

- `GRID_INSIGHTS_TOKEN` in Vercel (any long random string) if you want the insights dashboard. Without it the page
  says insights are not switched on and the record endpoint stores nothing unless Upstash is set.

### Verification

- Unit tests (new): decisive picks and runner-up, citation order and excerpts, the trace (including a refusal),
  closing-question trimming, slash commands, face moments, page actions, the pointer's aim, persona kits answerable
  from the site, the section suggestions, the selection chip's position, the fit report (labels, counts, server
  grading, PDF headers, 400 and 403 cases, a request cannot forge grades), the résumé diff, the insights (off by
  default, what is never shared, scrubbing, counting, the dashboard key and its 404 without one). Existing tests for
  the retrieval ranking, the 0.4 refusal threshold, citation numbering and confirm-before-send still pass.
- E2E (new, `tests/e2e/grid-phase4.spec.ts`): the trace and a pick, citations hover and passage, the slash menu, the
  "don't know" card never sending without Send, the recruiter kit, the fit report and its PDF, the pointer landing
  on its target, insights off by default and sending nothing until turned on, the voice toggle, the palette
  walkthrough and blur, the phone sheet's footer on screen; and the selection chip next to the cursor.
- Full e2e suite (under `taskpolicy -b`): 633 of 645 passed. Of the 12 misses, three were real and are fixed:
  two older GRID tests expected the old citation numbers and the "Thinking…" line (which is now kept as a hidden
  status for screen readers while the trace shows), and the selection chip did not move to the pointer when a drag
  paused before release. Two Products tests passed on a rerun. The other seven are the intro timing tests; at normal
  priority 25 of 27 pass, and the two skip tests take 187 to 256 ms against the local 180 ms bound (CI allows 300).
  The Phase 3 commit, built and timed the same way, gives 188 to 250 ms, so this is the machine running warm, not
  this phase. The GRID, AI, showpiece, match, palette and products specs were rerun after the fixes: all pass.
- Bundle: home initial JS 167.8 KB (was 167.2, budget 170). Lint, typecheck, 1,205 unit tests, the static and
  embeddings checks and the production build all pass.

### Colour audit (start and end of the phase)

Gradient guard passes (only the three functional masks). Everything new uses the existing tokens: the accent for
the active citation, Matched rows and the GRID pointer's ring; neutral borders and muted text for Partial; the
existing danger red (5.3:1 on night, 6.2:1 on paper) for Missing, always with an icon and a word. The orb's pulse is
opacity and scale only. No glow, neon, gradient or coloured shadow was added.

## Phase 5: Contact and finishing touches

### What changed

- **`git push` to send.** The send button reads `$ git push`. Pressing it keeps the existing validation and delivery,
  and prints a short push in the form while the request runs: `git push origin message`, the real object count and
  byte size of what you typed, then `remote: delivering to Vishal's inbox…`. Only when the server confirms delivery
  does it finish with `To vishalbg.vercel.app`, `message -> inbox` and `✓ deployed` in the accent colour. A checkmark
  draws itself and the border settles to the accent. The status line says "Message sent". With reduced motion the
  lines appear at once. Errors, the fallback and the 400 path are unchanged. The vCard, QR code, WhatsApp, LinkedIn,
  GitHub, copy buttons and the booking link are untouched; the copy buttons and links are now magnetic.
- **Page transitions.** A case study link (from the home page, `/work` or a project card) slides the page forward;
  "All work" and "Previous" slide it back, "Next" forward. It uses the View Transitions API through React's
  `ViewTransition` and Next's `transitionTypes`, a 32 px slide with a fade, and the existing title and image morph
  still runs. Browsers without the API navigate normally. Reduced motion (system or Settings) turns it off.
- **Easter eggs.** The Konami code (CosmoStrike) and `sudo hire vishal` in the terminal already existed and still
  work. New: **holding the logo** in the nav unlocks the hidden **Ink** theme (black and white). Hold again to go
  back; once found, Ink also stays in Settings. Ink was already reachable after four achievements.
- **Sound.** Still off by default, with the visible footer toggle that remembers the choice. Turning it on now plays
  a soft three-note boot chime (also on the first gesture of a later visit when it was left on), and buttons and
  links give a very quiet tap. Every cue stays under 0.05 gain and 0.6 s.
- **Day mode.** The paper look already existed in Settings; the footer now also has a one-click "Day mode" switch
  next to Sound. Night stays the default.
- **Now on the home page.** A "Now" section between Ask GRID and Contact: what I'm building, learning and looking
  for, with the update date and a link to `/now`. It reads `content/now.ts`, so editing that file updates both. It is
  on the section rail, and GRID suggests "What is Vishal doing right now?" while it is in view. The "building" line
  was still about version 4 and now describes this overhaul.

### Verification

- Unit tests (new): the push lines (object count, byte size), the boot and tap sounds (off until chosen, silent on
  plain text), the Ink toggle, the Now rows and their content.
- E2E (new, `tests/e2e/overhaul-phase5.spec.ts`): the Now section and axe; the footer day mode switch and that it is
  remembered; the logo hold to Ink and back; a case study link starting a `nav-forward` transition; and the push
  ending in `✓ deployed` under reduced motion, with axe. The existing contact test now holds the server reply and
  checks that `✓ deployed` never shows before delivery is confirmed.
- Full e2e suite (under `taskpolicy -b`): 638 of 652 passed. Of the 14 misses, six were real and are fixed: the
  `/now` link was 24 px tall on touch screens (now 44), the rail test expected six sections (Now makes seven), and
  the `j`/`k` keys and the tour looked only for direct children of `main`, which the page-slide wrapper had changed
  (they now take any section not inside another). Those specs rerun: 84 of 85 pass, and the one Products miss passes
  20 of 20 on repeat. The other seven are the intro timing tests: at normal priority 25 of 27 pass, with skips at
  188 to 194 ms against the local 180 ms bound, the same as the Phase 3 baseline on this machine.
- Lint, typecheck, 1,210 unit tests, the static and embeddings checks and the production build pass. Home initial JS
  168.2 KB (was 167.8, budget 170).

### Colour audit (start and end of the phase)

Gradient guard passes (only the three functional masks). The push uses the existing tokens: muted lines, plain text,
and the accent only for `✓ deployed`, the checkmark and the settled border. The celebration is a checkmark and an
opacity dip, with no confetti, glow or colour shift. The Now cards use the surface and border tokens with an accent
glyph. Day mode is the existing warm paper palette.

## Phase 6: The Arcade

### What changed

- **Five games, each finished.** All of them pause with Esc, P, the Pause button, a hidden tab or a lost window
  focus. Each has visible instructions before it starts, keyboard and touch controls, a Restart, and a quit back to
  the hub.
  - **Typing Race ("Ship the commit").** Thirty-second rounds of real commands, git messages and snippets from the
    stack (Spring Boot, Next.js, Firebase, Flutter, SQL). Tiers get harder every ten seconds (commands, then git,
    then code). The clock starts on the first key. A wrong key is refused and counts against accuracy. The HUD
    shows WPM, accuracy and a streak of clean lines; the score is net WPM.
  - **Bug Squash.** A fake staging dashboard with five lanes. Plain, fast and armoured (two hits) bugs crawl toward
    the production bar, along with green ✓ "features" that must not be hit. Combos multiply points up to ×4. Three
    escapes end the round; it lasts 45 s at most. Tap or click a bug, or press 1 to 5 for the lowest bug in a lane.
  - **Deploy Runner.** A one-button runner. A small rocket dodges merge conflicts, failing tests and null pointers
    (at head height: stay down or time the jump), collects green checks and speeds up. Space, ↑, W, a click or a tap
    jumps, with coyote time and a jump buffer; ↓ drops faster.
  - **Branch Snake.** Snake drawn as a git graph: commits are the food, the head is labelled HEAD, and merge
    conflicts appear on the board as it grows. Arrows or WASD, a swipe or mouse drag, and an on-screen direction pad
    on touch screens.
  - **Packet Router.** Ten hand-designed levels inspired by LanSymphony. Lay cables within a budget so the packet
    reaches its destination. Unstable nodes drop out the moment you send, and from level 4 the shortest route is a
    trap. Each level has a one-line intro; stars reward using fewer cables. Cables are real buttons (Tab, then Enter)
    and S sends. A unit test checks that every level is solvable and that the traps really are traps.
- **Hub.** `/arcade` and the full-screen arcade overlay share one hub: five cards with small animated SVG previews,
  the best score or par, and an "Unplayed" badge.
- **Ways in.** "Arcade" in the nav, the footer and the sitemap; `play`, `play list` and `play <game>` in the
  terminal (`insert coin` is hidden); in GRID, `/play`, `/play runner`, "let's play a game", "I'm bored", "open the
  arcade", "play snake"; the Omnibar ("Open the arcade" and "Play …" for each game); typing the word `arcade`
  anywhere; and `/arcade?play=<game>` deep links, which is where shared links go.
- **Take a break.** A small corner card appears once per session, on the home page only, after 2.5 minutes of
  visible time. It never shows while the visitor is reading the hero, Work, Ask GRID or Contact, while typing
  (including a half-written contact message), while a dialog or the tour is open, or after they have already
  opened the arcade. "Not now", Esc or 25 s of no answer dismiss it, and it does not come back that session.
- **Discoveries.** The counter goes from 8 to 12: playing a game, beating a par, routing all ten packets, and
  finding the hidden Ink theme. The ◆ beside "N/12 discovered" turns once when you find something. The four new
  ones also show a short toast with a reward taken from `content/profile.ts`: CosmoStrike's Gamecraft result, the
  languages he speaks, LanSymphony's OpenBuild result, and the Ink theme. Older discoveries stay silent apart from
  the counter, so nothing new interrupts reading.
- **GRID.** A new `open_arcade` tool and game card. GRID answers "what games are on this site?" with the five games
  from the catalogue, cites `/arcade`, and does not launch anything. "Play the LanSymphony walkthrough" still opens
  the walkthrough, not a game. The corpus has an arcade passage, re-embedded. After every round GRID adds one short
  line about the score (warm-up, personal best, twice par, and so on).
- **Scores and sharing.** Best scores, plays and Packet Router stars are kept in `localStorage` (`arcade:v1`).
  "Share my score" draws a 1200×630 card (game, score, site name, theme colours) and uses the Web Share sheet with
  the image where available. Otherwise it saves the PNG and copies the `/arcade?play=<game>` link.
- **Optional global board** (not for Packet Router). It is opt-in: nothing is sent until the visitor opens the
  board and presses "Add my score". It stores only a 2–16 character nickname (or "anonymous") and the score, for
  180 days, top 100 per game, with no account, email or location.
  - The endpoint checks the origin, a 400-byte limit and a zod schema, and rate-limits by salted IP hash: 10 posts
    an hour, 60 reads per 10 minutes.
  - Nicknames go through a profanity and impersonation filter (English and Hindi, leetspeak, reserved names such
    as "vishal" or "admin"; no links, emails or long digit runs).
  - Scores are checked for plausibility: a minimum play time and a cap on score per second.
  - Where Upstash is not configured, the board says so and keeps scores local.
- **Engineering.** Every game is its own chunk, loaded only when opened; nothing arcade-related is in the first
  load (home initial JS 168.6 KB, +0.4 KB of event wiring). Bundled on their own, the games weigh 4.7 to 9.1 KB gz
  and the overlay and hub 25.3 KB, all under the 30 KB budget now enforced by `pnpm check:bundle`.
  - Canvas games use a fixed 60 Hz timestep with a capped catch-up and correct device pixel ratio. They resize with
    their box, follow theme changes, and release every listener, observer and animation frame on exit.
  - The page behind the overlay is inert and cannot scroll. Focus starts on Start, goes to Resume when paused and to
    Play again at the end, and returns to the card (or the opener) on the way out.
  - Under reduced motion the moving games run slower (bugs at 70% speed, a slower runner and snake), bugs stop
    wiggling, the ground stops scrolling, the packet arrives without travelling and the previews hold still. No
    game shakes the screen or flashes.
  - Sound stays off by default and uses the site-wide switch, which the arcade header also shows.

### Arcade cursors

Per-game cursors are described in `docs/CURSOR.md` ("Arcade cursors"). In short: the text bar for Typing Race, a new
small `aim` reticle for Bug Squash, "Jump" for Deploy Runner, "Swipe" for Branch Snake, and "Link"/"Unlink" on Packet
Router's cables.

### Verification

- Unit tests (new, `tests/unit/arcade.test.ts`, 47 tests) need no rendering:
  - typing WPM, accuracy, refused keys, streaks and tiers;
  - squash kinds, decoys, combos, lanes, lives and calm speed;
  - runner collisions, jump buffer and speed caps;
  - branch growth and crashes;
  - every Packet Router level is well formed and solvable, and from level 4 the shortest route is a trap;
  - stars, progress and its clamping, the discoveries and their rewards, GRID's score lines, nickname filtering, the
    break prompt's rules, and the GRID, slash and terminal entry points (including that "play the LanSymphony
    walkthrough" still opens the walkthrough).
- E2E (new, `tests/e2e/overhaul-phase6.spec.ts`, 14 tests):
  - the hub, its previews and axe, with no script loaded before a game opens;
  - focus, scroll lock, Esc to pause and resume, and focus back on the card after closing;
  - a clean line and a refused key in Typing Race;
  - Packet Router level 1 by keyboard, with three stars and level 2 unlocked;
  - a finished run's score, GRID line, share action, stored best and axe;
  - the global board making no request until opened, and only a GET then;
  - `play list` and `play squash` in the terminal; GRID's games answer and `/play runner`;
  - the typed `arcade` egg and the Omnibar; `?play=` deep links;
  - the break prompt with a fake clock (not over Work, dismissed for the session);
  - still previews under reduced motion;
  - the phone layout: direction pad, 44 px controls, no sideways scroll at 375 px.
- Full e2e suite (under `taskpolicy -b`, two workers): 641 of 666 passed.
  - Eighteen of the misses were real, one cause: the new Arcade link made the header 34 px too wide at 768 px, and a
    log post's long breadcrumb 20 px too wide at 1024. The Search button now hides its ⌘K hint below 1280 px (it
    keeps the label and the shortcut); the header fits at 768, 1024, 1280 and 1440.
  - One expectation changed: the Explorer list has 10 "not found yet" of 12.
  - Those specs and the arcade spec rerun: 93 of 93 pass (the pinned-stage miss passed on rerun).
  - The other six are the intro timing tests: at normal priority 25 of 27 pass, with skips at 194 and 199 ms
    against the local 180 ms bound, the same as earlier phases on this machine.
- Lint, typecheck, 1,262 unit tests, the static and embeddings checks (66 passages, the arcade one re-embedded) and
  the production build pass. Home initial JS 168.6 KB (was 168.2, budget 170).

### Colour audit (start and end of the phase)

The gradient guard passes (still only the three functional masks). The games use the existing tokens:

- Bugs, conflicts and failing tests are `--danger`; armoured bugs and null pointers are `--warning`.
- Checks, features, the branch and the laid cables are the one accent.
- Everything else is text, muted, border and surface.

There is no glow, no coloured shadow, no screen flash and no confetti; the discovery mark is a single turn of an
accent glyph. Share cards are drawn from the current theme's tokens, so a day-mode share is warm paper.

## Phase 7: Reasons to come back

Nothing in this phase is in the first load. Each feature is its own lazy chunk or its own page. Everything stored
about a visitor stays in their browser. The two exceptions are the pixel wall (a pixel they choose to place) and
the GRID stats (only from visitors who already opted in to the existing insights). Work, résumé and contact stay
one tap away on every new page: the header, and the bottom dock on phones.

### What changed

1. **Return visits.** `localStorage` (`visit:v1`) keeps the first and last visit, a visit count, the number of
   distinct days and the last content page read. Nothing leaves the browser.
   - A visitor away for more than 30 minutes sees a small welcome card (bottom left, above the dock on phones). It
     says when they were last here and what changed since: GitHub contributions, new Ship Log posts and site
     releases, from `/api/pulse`, which reads the same data the site already shows.
   - The card has links to continue on the last page, read the newest post, see what's new in the latest version,
     or play today's daily route. Esc, ✕ or 20 seconds close it, and it shows once per session.
   - Elements carrying `data-since` (post titles, changelog entries, the footer's Changelog link) get a small "new"
     pill when they are newer than the last visit.
   - GRID's empty state greets by local time ("Good evening", "Up late?"), adds "Welcome back" for a returning
     visitor and offers "Continue where you left off: <page>".
2. **Daily route** (`/daily`). One Packet Router network a day, generated from the UTC date with a seeded
   generator, so everyone gets the same one.
   - Every candidate is solved before it is used. It needs a par of at least 3, the budget is par + 2, and
     candidates whose shortest route runs through an unstable node are preferred. A unit test solves a year of days.
   - The page shows route number, date, streak, best streak and a countdown to midnight UTC. Streak and results are
     kept locally (`daily:v1`).
   - After solving, "Share result" gives a Wordle-style result: route number, stars, cables against par, a 🟩⬜⬛
     grid of the route, and a link to `/daily`. The Web Share sheet is used on phones; elsewhere it copies.
   - There are links from the arcade, the footer, the Omnibar, the terminal (`daily`, `open daily`) and GRID ("is
     there a daily puzzle?").
3. **Collection.** The "discovered N/12" counter is now a collection of 20 items, grouped by where they hide:
   around the page, in the games, in the terminal, in GRID, and across the site.
   - Four are new shards: small diamonds tucked at the end of the timeline, under the stack, beside the GitHub link
     in Activity, and next to the Now date. They are 24 px, or 44 px on touch screens.
   - The rest are new secrets: `ls -a` and `cat .secret` in the terminal, the hidden `/credits` in GRID, the daily
     route, and coming back on another day.
   - Each find plays a short tap sound if sound is on, shows a toast and unlocks a reward. Rewards are four cosmetic
     cursors (Block, Hollow, Frame, and Orbit for the full set), the Ink theme, three facts from
     `content/profile.ts`, and build notes on how something was made. Every note was checked against the code.
   - The Collection panel (footer, Omnibar, terminal `collection`) shows progress, hints for what is still missing,
     each reward with its Use button, and the final reward.
4. **Notes and changelog.** The brief's "Notes" are the existing Ship Log: MDX posts, RSS at `/log/rss.xml` and
   reading time were already there.
   - New: the post title morphs between the list and the post with the View Transitions API (`ViewTransition`), and
     the list, posts and changelog slide in the direction you are going.
   - New `/changelog`: release notes for the site itself, versions 1.0 to 6.7, each written from real commit and PR
     titles (`content/changelog.ts`).
   - The three posts are still drafts from Phase 5 and need rewriting in your voice (see placeholders).
5. **Mission Control** (`/mission`, refreshed every 5 minutes):
   - **Production sites:** state, response time and uptime over the last 24 hours, from the existing status checks.
     Each real probe is now recorded in Upstash (400 kept, 2 days). The page says plainly that probes only run when
     someone loads a page that shows status, so the count varies with traffic. Golden Verdict is labelled "client
     site, handed over".
   - **This site:** version, deploy time and commit.
   - **GitHub:** 30 days of contributions, 7- and 30-day totals, streak and latest push. When the data is the saved
     snapshot, the heading names the snapshot's end date rather than claiming "the last 30 days".
   - **GRID today:** questions answered today and the three most asked project topics. It appears only when the
     insights store exists, counts only visitors who opted in, and never shows a question.
6. **Pixel wall** (`/wall`). Built, because it can be made safe:
   - A 32×20 board and five muted colours plus Clear. Nothing else is accepted: the server takes `{x, y, c}` through
     a strict zod schema and a range check.
   - One pixel per visitor every 2 minutes (salted IP hash) and 600 an hour across everyone. The endpoint also
     checks same-origin and a 200-byte body limit.
   - No text, no uploads, no names. The board is a fixed dark square in both themes.
   - **Kill-switch:** `PIXEL_WALL=frozen` keeps it visible but read-only; `PIXEL_WALL=off` hides it. **Reset:**
     `DELETE /api/wall` with `Authorization: Bearer $WALL_ADMIN_TOKEN`.
   - Without Upstash (local and hermetic builds) the wall says it is resting and accepts nothing.
   - Keyboard: arrows move, Enter places, 1–5 pick a colour.
7. **Visit card.** "Make my visit card" in the Collection panel draws a 750×1050 trading card in the current
   theme: rank (Visitor to Full set), the 20 squares of the collection, best game score, daily streak and the date.
   It is shared as a PNG or downloaded. It contains no name and no personal data.
8. **Labs** (`/labs`). Three experiments, each labelled "Experiment" and loaded only on its own page:
   - **Flow field:** thin lines on a slow noise wind; the pointer stirs a whirl. 260 particles on phones, 700 on
     desktop, and a still frame under reduced motion.
   - **Calm palette:** one colour becomes a ten-step scale and a neutral, with contrast ratios and CSS variables.
     Saturation is capped so it stays calm.
   - **Regex tester:** matches and groups highlighted. It runs in a worker that is stopped after 600 ms, so a
     catastrophic pattern cannot freeze the page.
   - The **shader playground was not built.** Live shaders are mostly gradients, glows and saturated colour, which
     the colour direction rules out. The palette tool and the regex tester take its place.
9. **Time and season.** The background shifts very slightly with the visitor's local time (dawn, day, dusk,
   night), in both themes. Every text colour still passes 4.5:1, and the lowest day-mode accent ratio is 4.76.
   - GRID's greeting and ambient mode follow the time. In December, "happy holidays" appears in the footer, in
     GRID's greeting and as slow square snow in ambient mode.
   - Both have switches in Settings ("Time of day", "Seasonal touches").
10. **Ambient mode** (Settings → Ambient mode, the Omnibar, or `ambient` in the terminal). Off by default.
    - A full-screen field of breathing squares in the accent at 30 fps, with a clock and a greeting. It pauses when
      the tab is hidden and is a still image under reduced motion.
    - An optional soundscape: soft brown noise and slow sine pads, off until pressed.
    - Full screen, and Leave (Esc). Focus is trapped while it is open, and the pointer hides when idle.

### What you need to set

- **Upstash** (already used for the leaderboard). It also powers the pixel wall, uptime history and GRID stats;
  without it those panels say they are not recorded yet.
- `PIXEL_WALL` (`on`, `frozen` or `off`; unset means `on` when Upstash exists) and `WALL_ADMIN_TOKEN` (a long random
  string, for reset) in Vercel. Both are documented in `.env.example`.
- When this branch is merged, set the 6.7 date in `content/changelog.ts` to the merge date.

### Verification

- Unit tests (new, `tests/unit/return-visits.test.ts`, 29 tests), with no rendering needed:
  - the collection: 20 items, hints, places, rewards, cursor unlocks and the full-set reward. The facts in rewards
    are pinned to `content/profile.ts`.
  - the daily route: same day gives the same network; a year of days, each solved within its budget with no cable
    through another node; most hide a trap; numbering, countdown, streak rules, junk storage, and a share text that
    carries no personal data.
  - visit counting, remembered pages, "since your last visit" lines and the tint and season switches.
  - changelog order, wall validation and fixed canvas size, regex and palette tools, ambient noise range, visit-card
    rank and best game, the terminal dotfile, GRID's `/credits`, daily and what's-new answers, GRID stats, and
    24-hour uptime.
- E2E (new, `tests/e2e/overhaul-phase7.spec.ts`, 12 tests, all pass):
  - solving today's daily route by keyboard: three stars, streak 1, the secret, a copied share text, and axe;
  - the welcome for a returning visitor (axe, Esc, "new" badges, once per session), and no welcome on a first visit;
  - a shard and the Collection panel (axe);
  - the terminal dotfile; Mission Control's labels (axe); the wall resting and refusing writes without a store;
  - Labs (regex, error and palette; axe); ambient mode (axe, Esc); the tint and season switches;
  - on a phone, the dock still offers Work, Résumé and Contact while the welcome shows, shards are 44 px, and five
    new pages have no sideways scroll at 375 px.
- Two bugs found in the browser and fixed:
  - The welcome never appeared: a lazy sibling suspended on first mount, React ran the visit's `useState`
    initializer twice, and the second run saw the session the first had just started. The start is now computed
    once per page load.
  - Day one of the daily route was numbered #0 in time zones still on the previous UTC day.
- Checked by hand at 375, 768 and 1440 px, dark and day: `/daily`, `/mission`, `/wall`, `/labs`, `/labs/palette`,
  `/changelog`, the welcome card, the Collection panel and ambient mode.
- Lint, typecheck, 1,290 unit tests, the static check (36 prerendered routes), the embeddings check (66 passages,
  unchanged) and the production build pass.
- Home initial JS: 168.7 KB (+0.1 KB, budget 170). `pnpm check:bundle` now also budgets each new lazy piece at
  30 KB gz. The Collection panel weighed 121 KB at first, because rewards imported the profile and with it zod.
  The labels now live in their own module and the facts are literals pinned by a test, which brought it to 24.6 KB.
  The other pieces: daily 11.4, visit card 6.0, ambient 2.7, wall 2.5, labs 1.8 to 2.3, welcome 1.5.
- The full e2e suite was still running at commit time (no failures in the first 136 of 651). Its result is
  reported with Phase 8.

### Colour audit (start and end of the phase)

The gradient guard passes (still only the three functional masks). Every new colour is a palette token or one of
the palette's own hex values: the accent, its darker moss, and the neutral scale. The wall's five
colours are chalk, stone, slate, leaf and moss. The time-of-day tints move the background by a few units at most.
There is no glow, no coloured shadow, no gradient, no confetti and no flashing. The collection animation is a single
turn of the shard, and it is off under reduced motion.

## Phase 8: Effortless to connect with me

Anyone who wants to reach Vishal can now do it in one or two taps from any page, on any device, without hunting for
details.

### What changed

1. **"Let's talk" everywhere.** The nav item, the phone dock's Contact button, a short line at the end of every case
   study and Ship Log post, the 404 page and the empty Ship Log all open a compact contact panel without leaving the
   page. On a phone it is a bottom sheet; from 640 px it is a 460 px side panel. It is a real link to the new
   `/contact` page, so a middle click, a new tab, no JavaScript or a slow connection all still work. The panel
   offers:
   - send a message and book a 15-minute call, as two tabs;
   - email, WhatsApp (with a friendly first line already typed), LinkedIn and GitHub;
   - the résumé download and Save contact (vCard);
   - a "Copy a link to this page" button;
   - on desktop, a QR code that opens the same contact page on a phone.

   Focus moves into the panel and returns to the button that opened it. Esc closes it.

2. **Smarter form.** Name, "Email or phone" and message, plus an optional "What's this about?" choice: Hiring,
   Freelance project, Hackathon teammate or Just saying hi. The topic:
   - changes the message placeholder;
   - shows "Role / company" only for hiring and freelance;
   - tags the email subject (for example `[Hiring]`).

   Each message also carries the page it was sent from. Validation is inline, and a phone number is accepted (7 to 15
   digits). Spam protection is unchanged and invisible: a hidden field plus five messages per ten minutes per visitor
   on the server. No CAPTCHA was needed.

   Delivery now goes to the inbox (Resend) and the phone (Telegram) in parallel. The server reports which ones
   succeeded, and the `git push` animation shows one line for each. The message only fails if both channels fail. If
   the sender gave an email address, they get the confirmation email. If they gave a phone number, the email to
   Vishal offers a Call button and warns that replying to the email won't reach them.

3. **Booking built in.** `/api/slots` reads the next seven days of free times from Cal.com's public slots API (no key
   needed; cached for five minutes). The panel shows the next three days, in the visitor's own time zone, labelled
   with its readable name (for example "India Standard Time"). Each time opens Cal.com already on that slot. I checked
   this on the live booking page: it goes straight to "Confirm your details". If Cal.com is slow or down, the tab
   falls back to the plain booking link, and the space is reserved, so nothing jumps.
4. **GRID.**
   - "How long does he take to reply?", "Is he available?" and "What time is it for him?" get an answer from the
     availability file: the reply time, his local time and a night note when it is late in Bengaluru. The answer
     comes with the booking card.
   - The booking card now shows the same availability line and live free times.
   - Drafts (interview invite, intro, project enquiry, hackathon team) gained "Open in my email app" and "Open in
     WhatsApp", both filled with the draft text.

   Nothing is ever sent by GRID itself. The visitor sees the exact text and presses send in their own app, or Send on
   GRID's confirm card as before.

5. **Reply expectations.** `content/availability.ts` holds the real setting: `available` or `away`, "usually replies
   within …", an optional away-until date and note, the city and the time zone. The panel, the `/contact` page, the
   form's status line, the confirmation email and GRID all read it. The line shows Available or Away, his local
   time, and a note at night.
6. **Share and be found.**
   - Every page now has its own share image: `/arcade`, `/daily`, `/labs`, each lab, `/mission`, `/changelog`,
     `/wall`, `/contact` and `/privacy` were missing one.
   - Every page uses the large Twitter card.
   - `/contact` has Person and ContactPage structured data, with a ContactPoint carrying the email address, phone
     number and languages. It is also in the sitemap and in the command palette as "Let's talk".
   - The share button copies a clean link, with no query string or hash.
   - Added `/humans.txt` and `/.well-known/security.txt`. The latter expires 2027-12-14; renew it before then.
7. **Every dead end has a contact.**
   - The 404 page: "Followed a link that should have worked? Tell me and I'll fix it."
   - The error page and the last-resort error page: an email link, kept to one tiny module so they stay light.
   - The empty Ship Log, and the end of every case study and post: a friendly line with Let's talk and the email
     address.
   - A failed GRID answer: an "Or email him directly" link next to the error, like GRID's message card already had.
8. **Privacy.** The Privacy page's contact section now says exactly what the form collects (name, email or phone,
   message, optional topic and role, and the page path) and why. It says where messages go: the inbox, plus the phone
   where set up. It says contact details are used only to reply: never a newsletter, never shared, never sold. It
   covers the ten-minute salted-hash rate limit, and the fact that free times are fetched by the server without any
   visitor data while the time zone stays in the browser.

Fixed along the way (from the Phase 7 full run):

- A stale test (12 → 20 achievements).
- The home page had grown past its 11,000 px budget at 1440, because two hidden shards had their own rows. They now
  sit in the gap between sections.
- Home CLS at 360 px was 0.054. Three causes:
  - the hero eyebrow and the "I'm here to" row changed line count when the web font loaded;
  - the scroll-linked weight effect on section titles changed letter spacing, which re-wrapped "Where I've shipped"
    on phones. It now runs only from 768 px, where every title fits on one line.

  CLS at 360 px is now about 0.002.

### What you need to set

- `content/availability.ts`: check `replyWithin` ("a few hours" is a placeholder; put what is honest). Switch
  `state` to `away` with `awayUntil` and an optional `awayNote` when you are travelling or busy.
- `TELEGRAM_BOT_TOKEN` and `TELEGRAM_CHAT_ID` in Vercel, if you want form messages on your phone too. Without them
  messages go to the inbox only, and the sent message lists only the inbox.
- `public/.well-known/security.txt` expires on 14 Dec 2027.

### Verification

- Unit tests (new, `tests/unit/contact-phase8.test.ts`, 26 tests):
  - availability: pinned to the profile; the away wording; local time; and the night note only at night.
  - Cal.com:
    - the event comes only from cal.com links;
    - the slots parser drops malformed data;
    - grouping happens by the visitor's day, with caps;
    - deep links carry the slot;
    - the route falls back on errors.
  - the form:
    - email or phone;
    - topics and placeholders;
    - topic and page cleaned on the server (unknown values dropped);
    - the tagged mailto subject.
  - the owner email shows the topic, the page and a Call button for phone numbers.
  - delivery lines, the contact structured data and GRID's reply-time answer.
- E2E (new, `tests/e2e/overhaul-phase8.spec.ts`, 14 tests, all pass):
  - the nav opens the panel without navigating, with the reach line and all six direct links; axe passes; Esc
    returns focus.
  - booking with mocked slots, which deep-link to Cal.com; and the fallback with none.
  - from a case study, Hiring is preselected; switching to "Just saying hi" hides Role / company; a phone number
    sends topic and page; inbox and phone both show.
  - the invalid-reach message; the clean share link; and GRID's reply-time answer with live slots.
  - `/contact` has structured data, a share image, a large card and passes axe; so do the seven other new pages.
  - the QR, `humans.txt` and `security.txt` are served.
  - the 404 nudge opens the panel; the privacy wording is in place.
  - at 375 px the dock opens a bottom sheet with no sideways scroll, slot buttons are at least 44 px, and `/contact`
    fits and passes axe.
- Updated existing tests for the new email error text, the `/contact` source link, the dock (Contact now opens the
  panel) and the nav (Let's talk is a link, not a scroll target).
- Checked by hand at 375, 768 and 1440 px, dark and day: the panel from the nav, the case study and the dock; both
  tabs with live Cal.com times; `/contact`; and the 404 page.
- Lint (6 known warnings, 0 errors), typecheck, 1,319 unit tests, the static check (47 prerendered routes, 24 API
  routes), the embeddings check (66 passages, unchanged) and the production build pass.
- Home initial JS: 169.9 KB (budget 170). The error boundaries load on every page, so they import only the email
  address, not the whole contact block. The contact panel is a lazy 24.6 KB and the slot picker is 3.2 KB.
- Full e2e run for Phase 7 (finished after that commit): 648 passed and 3 failed. The failures were the stale
  achievement count, the home height and the 360 px CLS, all fixed above.
- Island placeholder heights were re-measured (`pnpm islands --write`) after the smart form grew a topic row, so the
  form's placeholder matches its loaded height at every width.
- Full e2e run on the final Phase 8 build (intro tests run on their own, see below): 665 passed, 0 failed.
- Screenshots of the finished site are in `docs/overhaul-screens/`: 11 views (hero, Work, a case study, Experience,
  the contact panel, booking, GRID, the arcade, Daily, Mission, the 404) in dark and day at 375 px and 1440 px.
- The intro tests, run alone at normal priority: 25 of 27 pass. As in every earlier phase, the two skip-timing tests
  miss the local 180 ms bound on this Mac's headless Chromium (184 to 197 ms over a repeat run); CI allows 300 ms.
  Phase 8 does not touch the intro.

### Colour audit (start and end of the phase)

The gradient guard passes. The only colours added are palette tokens. The QR code uses the palette's own ink and
chalk neutrals, like the existing QR codes. The availability dot is the accent when available and muted when away.
The selected tab is marked by an accent border as well as a fill, so it is not shown by colour alone. There is no
glow, shadow or gradient.

## Final measurements

### Performance found while measuring, fixed after the Phase 8 commit

- **The cursor light wrote to the root element on every move.** On touch screens it also drifts by itself, so it
  set `--mx` / `--my` on `<html>` every third frame, forever. A custom property on the root is inherited by every
  element, so each write restyled the whole page (2,431 elements). The light's position now lives on `.backdrop`,
  the only element that reads it. Home's style-and-layout time under Lighthouse fell from 3.1 s to 0.9 s and Speed
  Index from 2.8 s to 2.0 s. The light looks and moves the same.
- **Skeleton placeholders pulsed `background-color`**, which repaints on the main thread. They now pulse opacity,
  which the compositor runs.
- **`/contact` heading order:** the "Or reach him directly" heading was an `h3` straight after the page's `h1`; it is
  an `h2` now. Accessibility on `/contact` went from 99 to 100.

### Lighthouse, mobile (5 runs each, median performance)

Measured on this Mac on 16 December, back to back. The preview deployment of this branch sits behind Vercel's login,
so my local runs could not reach it; the pull request's own Lighthouse check could (below). "Local" means `next start` on this
Mac with every key blanked; it has no CDN or HTTP/2, so it reads lower than production (the Talnio case study scores
99 on production and 91 locally with nearly the same page).

| Page           | Production today (`main`) | `main`, local | This branch, local | A11y / BP / SEO (branch) |
| -------------- | ------------------------- | ------------- | ------------------ | ------------------------ |
| `/`            | 91                        | 94            | 89                 | 100 / 100 / 100          |
| `/work/talnio` | 99                        | 92            | 90                 | 100 / 100 / 100          |
| `/contact`     | (new page)                | (new page)    | 93                 | 100 / 100 / 100          |

- Accessibility, Best Practices and SEO are 100 on every page measured.
- **The home page misses 90 locally by one point** (89 in four runs of five, 93 in one). The gap from `main` is the
  simulated LCP: 3.6 s against 3.1 s. Since Phase 1 the portrait is shown on phones and is the largest element, and
  about 60 KB more is in flight before it (8 KB of HTML, 8 KB of CSS, the 23 KB display face, the 15 KB photo). In a
  real Chrome load the two builds paint the same way: the first contentful paint and LCP are at 116 ms on this branch
  and 108 ms on `main`. TBT is 4–28 ms and CLS 0.014.
- **The deployed preview passes.** The pull request's `lighthouse` check (Lighthouse CI on the Vercel preview, 3 runs,
  through the automation bypass) passed every error-level assertion on 20 December: home performance ≥ 0.90 and the
  Golden Verdict case study ≥ 0.95 (median run), accessibility, best practices and SEO ≥ 0.95, CLS ≤ 0.05. The only
  warnings were LCP at 2.7 s and 2.9 s against a 1.8 s goal. The `lighthouse-prod` workflow records exact production
  scores after the merge.

### Before and after

| Measure                         | Before (`main` @ 72188dc)  | After (this branch)                              |
| ------------------------------- | -------------------------- | ------------------------------------------------ |
| Home initial JS (gzip)          | 164.3 KB                   | 169.9 KB (budget 170 KB)                         |
| Intro                           | 5.6 s desktop, 4.8 s phone | 3.8 s desktop, 3.5 s phone, skippable throughout |
| Lighthouse mobile, home (local) | 94 / 100 / 100 / 100       | 89 / 100 / 100 / 100                             |
| CLS, home (Lighthouse, local)   | 0.002                      | 0.014                                            |
| New runtime dependencies        |                            | `lenis` only                                     |

## Not done, and why

- **Exact Lighthouse scores on the deployed preview are not recorded.** The CI check proves home performance ≥ 90
  there but keeps no report; locally it reads 89 (see above). Exact production scores arrive with the first
  `lighthouse-prod` run after the merge. Accessibility 100 is measured locally; the CI bar is 95.
- **Two intro timing tests miss the local 180 ms bound** on this Mac's headless Chromium (184–197 ms). The skip
  itself is a 120 ms fade; CI allows 300 ms. Every other intro test passes.
- **The shader playground was not built.** Live shaders are mostly gradients, glow and saturated colour, which the
  colour direction rules out. The palette tool and the regex tester take its place.
- **GSAP and React Three Fiber were not added.** They would cost about 40 KB and 150 KB gzip; CSS scroll timelines,
  IntersectionObserver, `motion` and canvas 2D cover the same effects.
- **Booking finishes on Cal.com.** The site shows live free times and deep-links the chosen slot to Cal.com's confirm
  step. Booking inside the site would need a Cal.com API key and storing visitors' details here.
- **No CAPTCHA on the contact form.** It has a honeypot, a minimum fill time and a rate limit. A CAPTCHA adds a
  third-party script and friction; add one only if spam gets through.
- **Nothing was changed on GitHub, LinkedIn or Vercel.** The GitHub suggestions are a draft in
  `GITHUB_IMPROVEMENTS.md`, kept out of git. No repository, profile, pinned item or setting was touched.
- **Content that needs you** is listed below. No metric, testimonial or number was invented.

## Placeholders you need to fill in

Settled on 20 December: the reply time is "2–4 hours" (`content/availability.ts`, also used by GRID's knowledge
base); the three Ship Log posts are published as written; the KSP Datathon result reads "Took part"; the Space Apps
result waits for NASA's announcement; changelog 6.7 and the new 6.8 carry the merge date.

Still open. Each one stays hidden on the site until it has a value:

- `content/now.ts` → `reading`: a book or paper you are reading.
- `content/profile.ts` metrics: Golden Verdict "Clients served", Talnio "Play Store installs", Virtual Tour
  "Visitors", and Global Fire's "Space Apps result" once it is announced.
- `content/interview.ts`: your own answers to GRID's 12 interview questions.
