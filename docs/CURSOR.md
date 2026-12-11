# The pointer layer (V5 · Phase 3)

The signature cursor, GRID's eyes, the section effects and the phone tap ripple. Everything here is decorative: none
of it can take a click, none of it moves the layout, and all of it is gone for reduced motion.

## When what loads

`components/delight/CursorHost.tsx` (mounted from `LateHosts`, once the page is idle) decides, and nothing is fetched
where it does not apply:

| Visitor                                   | Gets                                         |
| ----------------------------------------- | -------------------------------------------- |
| Mouse or pen with hover, motion allowed   | GRID's eyes follow the pointer (`EyeFollow`) |
| … and forced colours off                  | the section effects (`SectionFxHost`)        |
| … and the signature cursor not turned off | the signature cursor (`SignatureCursor`)     |
| Touch screen, motion allowed              | the tap ripple, below the hero (`TapRipple`) |
| Reduced motion                            | none of it                                   |

All of them listen through **one** pointer loop, `lib/pointer/loop.ts`: one passive `pointermove` / `pointerdown` /
`pointerup` listener and one `requestAnimationFrame` that runs only while the pointer moves, paused in hidden tabs.
A subscriber that arrives under a still pointer hears where it is on the next frame.

## The signature cursor

`components/delight/SignatureCursor.tsx`, with its decisions in `lib/cursor/geometry.ts` (pure, unit-tested).

- **Default**: an 8 px square on the 4 px grid, with a 16 px outline of four corners trailing it.
- **Over something you can press** (`a[href]`, buttons, tabs, options, menu items, `summary`, `label`,
  `[data-cursor]`): the four corners snap to its edges, 4 px outside, as brackets. Targets bigger than a third of the
  window (a whole card, a scene) are not bracketed.
- **Labels**: `data-cursor="open | play | drag | copy | ask"` hangs a chip with that word off the bottom-right bracket.
- **Reading text** (`p`, `li`, headings, `blockquote`, `dd`, `figcaption`, `pre`, `td`): the square becomes a block
  caret the height of the line.
- **Press**: five squares burst out in three steps. **Drag targets**: a 2 × 2 grip that closes up while held.
- **Text fields and iframes**: the signature cursor steps aside and the system cursor shows (the I-beam in the GRID
  chat box, the Omnibar, the contact form and the terminal; an iframe draws its own).

The system cursor is hidden only while the signature cursor is on screen (`html[data-pointer="signature"]`,
`styles/fx.css`), and comes back when the window loses focus or the pointer leaves it. The element is `aria-hidden`
and `pointer-events: none`.

**Classic cursor.** Anyone can turn it off: the palette's "Classic cursor / signature cursor", or `cursor classic` /
`cursor signature` in the terminal. The choice is kept in `localStorage` (`cursor:v1`, `lib/cursor/prefs.ts`) and
counted as `cursor_classic {on}`. Forced-colours modes always get the system cursor.

## GRID's eyes

`lib/grid/look.ts` turns a pointer position into an eye offset (at most 1.4 face units). Meet GRID's big face uses it
in `MeetGridLive`; `EyeFollow` does the same site-wide for the Omnibar's faces (round button and pill) and the dock's.

## Section effects

`components/fx/SectionFxHost.tsx`: one `IntersectionObserver`, 200 px ahead of the viewport, imports a section's
effect when it comes near and stops it when it leaves. Each effect is its own chunk (`components/fx/*.ts`).

| Section      | Effect                                                                                                              | How                                                 |
| ------------ | ------------------------------------------------------------------------------------------------------------------- | --------------------------------------------------- |
| Hero         | the whoami portrait's squares lean up to 1 px toward the pointer                                                    | the portrait's own canvas (`LEAN_EVENT`, `leanFor`) |
| Work         | the frame under the pointer tilts toward it, at most 4°; no transform at all at rest; not while the live site shows | `transform`                                         |
| Experience   | the lane nearest the pointer lights its line and commit dots                                                        | `data-hot`, an accent overlay's opacity             |
| Stack        | faint wires near the pointer bend up to 12 px toward it; the lit skill's wires go taut                              | each path's `d` (paint only)                        |
| Activity, 2D | cells within 3 of the pointer's cell (Chebyshev, ≤ 49) step up a level, ring by ring                                | a layer of squares over the calendar (paint only)   |
| Activity, 3D | the block under the pointer rises                                                                                   | inside `CommitCity`'s own draw                      |
| Meet GRID    | the eyes                                                                                                            | `MeetGridLive`                                      |
| Contact      | LET'S BUILD's squares within 60 px move away and spring back                                                        | a canvas over the SVG while they move               |
| Footer       | the VISHAL B G squares under the pointer lift a level                                                               | the same canvas renderer                            |

The pixel words keep their SVG underneath for no-JS and assistive tech; the canvas (`components/fx/pixel-canvas.ts`)
exists only while a square is out of place, then the SVG shows again.

## Tap ripple

`components/delight/TapRipple.tsx`: a fixed canvas the taps pass straight through. A touch or pen tap plays a 5 × 5
ring of contribution squares from where it landed, using the hero trail's ripple (`lib/hero/trail.ts`). In the hero
the trail plays its own, bigger ripple, so this one stays out of it. No hover effects on phones.

## Budget

Each piece is a lazy chunk with a 3 KB gz budget, checked by `pnpm check:bundle` (each is bundled on its own, which is
the most its chunk can weigh). At the time of writing: signature cursor 2.1 KB, eye follow 0.9, tap ripple 1.4,
effects host 0.5, and the effects 0.7 to 2.1 (the pixel words carry the pixel font).

## Tests

- Unit: `tests/unit/cursor.test.ts` (what the pointer is over, bracket geometry, the classic preference, the pointer
  loop, GRID's eyes, the terminal command), `tests/unit/section-fx.test.ts` (each effect's math, the small ripple).
- E2E: `tests/e2e/cursor.spec.ts`: brackets snap to a button, the label chip, the caret over prose, the system I-beam
  in all four text inputs, GRID's eyes, the press burst, axe; the classic cursor persists across a reload; nothing
  for touch, reduced motion or forced colours; every effect shifts no layout and takes no click; the tap ripple is
  touch only and off under reduced motion.
