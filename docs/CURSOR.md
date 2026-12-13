# The pointer layer

The site cursor, GRID's eyes, the section effects and the phone tap ripple. Everything here is decorative: none of it
can take a click, none of it moves the layout, and none of it is fetched where it does not apply.

## When what loads

`components/delight/CursorHost.tsx` (mounted from `LateHosts`, once the page is idle) decides:

| Visitor                                                                                                      | Gets                                                                       |
| ------------------------------------------------------------------------------------------------------------ | -------------------------------------------------------------------------- |
| Mouse or pen with hover (`(hover: hover) and (pointer: fine)`), not forced colours, cursor not set to Native | the site cursor (`components/cursor/SiteCursor.tsx`)                       |
| … with reduced motion                                                                                        | the site cursor as a plain dot: no ring, spring, stretch, magnet or ripple |
| Mouse or pen with hover, motion allowed                                                                      | GRID's eyes follow the pointer (`EyeFollow`)                               |
| … and forced colours off                                                                                     | the section effects (`SectionFxHost`)                                      |
| Touch screen, motion allowed                                                                                 | the tap ripple, below the hero (`TapRipple`)                               |

All of them listen through **one** pointer loop, `lib/pointer/loop.ts`: one passive `pointermove` / `pointerdown` /
`pointerup` listener and one `requestAnimationFrame`. A frame runs only while the pointer moves or a ticker asked for
one (`requestTick`, used by the cursor's spring until it settles), and never in a hidden tab.

## The site cursor

Three layers, kept apart:

| Layer         | File                                                    | What it does                                                                      |
| ------------- | ------------------------------------------------------- | --------------------------------------------------------------------------------- |
| State machine | `lib/cursor/machine.ts` (pure)                          | what the pointer is over (`classify`) and which mode that means (`modeFor`)       |
| Physics       | `lib/cursor/physics.ts` (pure)                          | the ring's spring, the velocity stretch, the magnet, "too big to frame"           |
| DOM           | `components/cursor/SiteCursor.tsx`, `styles/cursor.css` | writes transforms, CSS variables and `data-*` attributes; no React state per move |

The DOM layer reads layout only when the target changes (one `getBoundingClientRect` for a button it frames or a
magnetic element), never per frame. It sits in the top layer (`popover="manual"`, re-raised whenever another popover
opens) with `pointer-events: none` and `aria-hidden`, so it stays above dialogs, the palette and the settings popover
and works with portals and View Transitions.

### Look

A 6 px dot and a 32 px ring with a 1 px border, both `--text` (off-white at night, dark neutral in day mode). The
ring follows the dot on a spring and stretches along fast moves (at most 35 %). No glow, no colour.

### Modes

| Mode       | When                                                                   | Looks like                                                                     |
| ---------- | ---------------------------------------------------------------------- | ------------------------------------------------------------------------------ |
| `default`  | anywhere else                                                          | dot and ring; after 2.6 s still, the ring breathes                             |
| `link`     | `a[href]`                                                              | the dot turns into a small arrow; a label shows as a chip                      |
| `button`   | buttons, tabs, options, menu items, switches, `summary`, `label`       | the ring wraps the control 6 px outside its edges and leans toward the pointer |
| `text`     | reading text (`p`, `li`, headings, `blockquote`, `dd`, `pre`, `td`, …) | a 2 px bar the height of the line                                              |
| `drag`     | `data-cursor="drag"`                                                   | a 68 px ring with "Drag"                                                       |
| `dragging` | `drag` while the button is held                                        | a smaller filled ring on a looser spring, so it trails                         |
| `play`     | `data-cursor="play"`                                                   | a 76 px filled disc with "Play"                                                |
| `copy`     | `data-cursor="copy"`                                                   | a ring with "Copy", which flashes "Copied ✓" after a copy                      |
| `disabled` | `disabled` or `aria-disabled="true"`                                   | a dashed ring and a faded dot                                                  |
| `busy`     | inside `aria-busy="true"`                                              | a spinning arc                                                                 |
| `native`   | text fields, `select`, iframes, selected text, `data-cursor-hide`      | the site cursor fades out and the system cursor shows                          |
| `hidden`   | before the first move, after the pointer leaves the window, on touch   | nothing (no cursor parked at the top-left)                                     |

On press the ring dips and a ripple spreads from the dot. An element with `data-cursor-hold` fills an arc around the
ring over 0.7 s while held, then fires `cursor:hold`.

### API

```html
<div data-cursor="drag">…</div>
<!-- link | button | text | drag | play | copy -->
<a href="/work/x" data-cursor-label="Open">…</a>
<!-- any text; works with or without data-cursor -->
<a href="/#work" data-cursor-magnetic>View work</a>
<!-- the element leans up to 6 px toward the pointer -->
<div data-cursor-hide>…</div>
<!-- the system cursor inside, e.g. a canvas with its own -->
<div data-cursor-hold="logo">…</div>
<!-- hold to fill the ring, then `cursor:hold` bubbles -->
<div data-cursor-tilt><figure>…</figure></div>
<!-- the first child leans toward the pointer; the element's dot grid shifts the other way -->
```

```tsx
const cursor = useCursor(); // lib/cursor/signal.ts
cursor.flash("Copied ✓"); // shows a label for 1.2 s wherever the pointer is
```

A control inside a `data-cursor` area keeps its own mode (a button in a drag zone is still a button); a tag inside a
link names the link. The magnet moves the element through the `translate` property with `--cursor-pull-x/y`, so give
it a transition on `translate` if it should ease back.

### Safety

- The system cursor is hidden (`html[data-pointer="custom"]`, `styles/cursor.css`) only after the site cursor has
  drawn at the pointer, and comes back the moment it unmounts.
- Text fields keep the I-beam, `select` and iframes keep their own cursor, all through CSS, so it holds even if a frame
  is late. Selected text gets the system cursor through `data-cursor-native` on the hovered element.
- Focus rings are untouched: the cursor never takes focus and nothing it does changes `outline`.
- Forced colours: never mounted.

### Settings

Settings → Pointer: **Standard**, **Minimal dot** (the dot alone, no ring or magnet) or **Native**. Also the palette's
"System cursor / site cursor" and the terminal's `cursor standard | minimal | native`. Kept in `localStorage`
(`cursor:v1`); the earlier `signature` and `classic` values read as Standard and Native. Counted as
`cursor_style {style}`.

## GRID's eyes

`lib/grid/look.ts` turns a pointer position into an eye offset (at most 1.4 face units). Meet GRID's big face uses it
in `MeetGridLive`; `EyeFollow` does the same site-wide for the Omnibar's faces (round button and pill) and the dock's.

## Section effects

`components/fx/SectionFxHost.tsx`: one `IntersectionObserver`, 200 px ahead of the viewport, imports a section's
effect when it comes near and stops it when it leaves. Each effect is its own chunk (`components/fx/*.ts`).

| Section      | Effect                                                                                                              | How                                               |
| ------------ | ------------------------------------------------------------------------------------------------------------------- | ------------------------------------------------- |
| Work         | the frame under the pointer tilts toward it, at most 4°; no transform at all at rest; not while the live site shows | `transform`                                       |
| Experience   | the lane nearest the pointer lights; a ring marks it; a tooltip follows with the nearest commit's hash, role, dates | `data-hot`, `translate` on the ring and the tip   |
| Stack        | constellation nodes within 150 px drift up to 10 px toward the pointer and settle back; their lines follow          | each node's `translate`, each line's ends         |
| Activity, 2D | cells within 3 of the pointer's cell (Chebyshev, ≤ 49) step up a level, ring by ring                                | a layer of squares over the calendar (paint only) |
| Activity, 3D | the days within 3 cells of the pointer rise in a ripple (≤ 25), eased in and out                                    | inside `CommitCity`'s own draw loop               |
| Meet GRID    | the eyes                                                                                                            | `MeetGridLive`                                    |
| Contact      | LET'S BUILD's squares within 60 px move away and spring back                                                        | a canvas over the SVG while they move             |
| Footer       | the VISHAL B G squares under the pointer lift a level                                                               | the same canvas renderer                          |

The pixel words keep their SVG underneath for no-JS and assistive tech; the canvas (`components/fx/pixel-canvas.ts`)
exists only while a square is out of place, then the SVG shows again.

## Tap ripple

`components/delight/TapRipple.tsx`: a fixed canvas the taps pass straight through. A touch or pen tap plays a 5 × 5
ring of contribution squares from where it landed, using the hero trail's ripple (`lib/hero/trail.ts`). In the hero
the trail plays its own, bigger ripple, so this one stays out of it. No hover effects on phones.

## Work moments

`data-cursor-tilt` (Phase 2) is read by `components/cursor/WorkTilt.tsx`, a lazy chunk that loads for a mouse without
reduced motion, whichever cursor style is chosen. It joins the pointer loop, measures the element once on entry (and
on scroll), and writes `--tilt-nx` and `--tilt-ny` (−1 to 1) through a spring; `styles/cursor.css` turns them into a
rotation of up to 3.5°, a 1.5 px neutral edge line and a 6 px shift of the dot grid. It sets `data-tilting` while it
moves and removes everything once it has settled. Diagram frames do not tilt.

LanSymphony's peers can be flung (`flingVelocity` and `glide` in `lib/work/lan-sim.ts`), on the same loop.

## Experience, Stack and Activity moments

Experience and Stack use the section effects above. The Stack nodes carry `data-cursor-label` "Pin" or "Unpin", so
the site cursor names what a click does. The 3D city runs one animation loop of its own while something moves (the
idle turn, a flick coasting down, the ripple easing) and stops drawing once everything has settled or it is off
screen; it turns by itself only with motion allowed, and the flick and the ripple are for a mouse.

## GRID moments

- **Ask GRID about this.** Selecting 12 to 280 characters of page text with a mouse puts a small chip just below and
  to the right of the pointer (`chipSpot` in `components/grid/SelectionAsk.tsx`); a selection made without the mouse
  gets it above the selection instead. One click opens GRID with the passage as context. Not on touch screens, where
  the system menu sits in the same place, and not inside fields, dialogs, the chat or the tour bar.
- **GRID's pointer.** A second, labelled cursor ("GRID") that GRID moves during page actions and the tour
  (`lib/grid/pointer.ts`). It waits until its target is on screen and has stopped moving, glides there in 720 ms,
  pulses its ring twice and fades after 2.6 s (it stays put during a tour stop). It never takes the visitor's cursor:
  the page stays fully usable, and any wheel, touch or click outside the tour bar pauses the tour. Reduced motion and
  touch screens skip the glide. It is hidden in print.
- **Jump to source.** Citation numbers and chips carry `data-cursor-label="Jump to source"`; hovering one lights the
  passage.

## Contact and finishing moments

- **Magnetic contact buttons.** The `git push` button, the copy buttons and the link rows carry
  `data-cursor-magnetic`, so the ring leans toward them.
- **Push ring.** While the message sends, the form's `aria-busy` gives the ring its busy arc; when the server says
  it was delivered the cursor flashes "Deployed ✓".
- **Logo hold.** The nav logo carries `data-cursor-hold="logo"`. Holding it fills the ring and fires `cursor:hold`;
  `DelightHost` switches to the hidden Ink theme (or back to Night) and swallows the click that follows, so the page
  does not jump home. Touch and the native cursor have no hold, so Ink stays reachable from Settings once found.

## Arcade cursors

Each game sets its own cursor on its playfield only, so the header, pause menu and game-over buttons keep the normal
button ring (`components/arcade/cursor.ts`, from `GAMES[id].pointer`):

- **Typing Race:** the text bar over the line to type.
- **Bug Squash:** a new `aim` mode, a small solid ring with a 4 px dot and no label, so the bug under it stays
  visible.
- **Deploy Runner:** the filled `play` ring labelled "Jump" (a click anywhere jumps).
- **Branch Snake:** the `drag` ring labelled "Swipe" (a mouse drag works like a swipe).
- **Packet Router:** each cable is a button labelled "Link", or "Unlink" once laid; empty space keeps the default
  cursor.

The native cursor and touch screens are unaffected. `aim` adds a few lines of CSS; the cursor chunk is still 4.0 KB.

## Budget

Each piece is a lazy chunk, checked by `pnpm check:bundle` (each is bundled on its own, which is the most its chunk can
weigh). The site cursor has a 4.5 KB gz budget and weighs 4.0 KB (state machine, spring, magnet, labels, ripple and
hold included); the rest keep 3 KB: eye follow 0.9, tap ripple 1.5, effects host 0.5, the effects 0.9 to 2.1 (experience 1.5,
stack 1.3), work tilt 1.2. LanSymphony's sim has its own 3.25 KB budget (3.1 KB with the fling and the packet).

## Tests

- Unit: `tests/unit/cursor.test.ts`: what the pointer is over and which mode that is, the spring (settles, no big
  overshoot, a long frame does not explode, the drag spring lags), the stretch, the magnet, the styles and their
  migration, the terminal command, the preference, the pointer loop and its frame tickers, GRID's eyes.
- E2E: `tests/e2e/cursor.spec.ts`: no ghost before the first move; dot and ring follow; the link arrow; the ring
  wraps a button and the magnet leans; Copy → Copied; the bar over text; the system cursor in every text input, a
  `select`, an iframe and over selected text; above an open popover without taking its clicks; press ripple and axe;
  frame cost; Standard / Minimal / Native from Settings, the palette and the terminal, kept across a reload; the old
  classic choice kept; reduced motion gets a plain dot; nothing for touch or forced colours; every section effect
  shifts no layout and takes no click; the tap ripple.
