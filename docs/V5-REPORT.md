# V5 report: "It's me"

**Live:** https://vishalbg.vercel.app · **Repo:** https://github.com/vishalbg02/portfolio

V4 made the site a control room with GRID at its centre, but it still had no picture of Vishal, its entrance was 1.8 s
of CSS, and the pointer was the system arrow. V5 puts Vishal himself on the page:

- his portrait, redrawn as contribution squares;
- an entrance that boots into him;
- a pointer that belongs to the site;
- products a visitor can use from the page.

It was built in six phases, one branch and one squash-merged PR each, with three design checkpoints Vishal approved.
Every phase was gated by lint, typecheck, unit tests, the production build, the bundle budget, e2e with axe, visual
regression and Lighthouse CI. The V1–V4 rules held throughout: static pages, no gradients, truth only, and every earlier
feature kept.

## Before and after

| V4 (`c226c20`, the last V4 merge)           | V5                                          |
| ------------------------------------------- | ------------------------------------------- |
| ![V4 home, desktop](v4/home-desktop.webp)   | ![V5 home, desktop](v5/home-desktop.webp)   |
| ![V4 home, phone](v4/home-mobile.webp)      | ![V5 home, phone](v5/home-mobile.webp)      |
| ![V4 intro, desktop](v4/intro-desktop.webp) | ![V5 intro, desktop](v5/intro-desktop.webp) |

New in V5:

| The whoami card                         | The photo it reveals                     | The intro on a phone                      |
| --------------------------------------- | ---------------------------------------- | ----------------------------------------- |
| ![Pixel portrait](v5/whoami-pixel.webp) | ![Photo](v5/whoami-photo.webp)           | ![Intro on a phone](v5/intro-mobile.webp) |
| **The cursor on a button**              | **LanSymphony's protocol, to play with** | **The Virtual Tour, live in its scene**   |
| ![Cursor](v5/cursor.webp)               | ![LanSymphony](v5/lansim.webp)           | ![Virtual Tour](v5/vt-live.webp)          |
| **Golden Verdict: Try it live**         | **Talnio: scan to install**              |                                           |
| ![Try it live](v5/gv-try-live.webp)     | ![Talnio QR](v5/talnio-qr.webp)          |                                           |

## What shipped

| Phase | PR                                                                                                             | What                                                                                                                                                                                                                                                                                            |
| ----- | -------------------------------------------------------------------------------------------------------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| 0     | [#33](https://github.com/vishalbg02/portfolio/pull/33), [#34](https://github.com/vishalbg02/portfolio/pull/34) | Finished V4: visual flakiness fixed in the tests, both PRs merged on green baselines                                                                                                                                                                                                            |
| 1     | [#35](https://github.com/vishalbg02/portfolio/pull/35)                                                         | The pixel portrait (`pnpm portrait`, 20/36/64-column grids, ASCII and a small web photo; the original is never committed) in the hero's whoami card (hover, focus or tap for the photo), the terminal's `whoami`, GRID's brief, Contact and the social card · 🛑 Checkpoint 1                   |
| 2     | [#36](https://github.com/vishalbg02/portfolio/pull/36)                                                         | The opening sequence: boot, the real contribution year raining in, the portrait built from it, GRID's face, the hand-over. 5.6 s desktop, 4.8 s phone, a 1 s return version, skippable by any input, replayable; a 7 KB engine in a worker with main-thread and CSS fallbacks · 🛑 Checkpoint 2 |
| 3     | [#37](https://github.com/vishalbg02/portfolio/pull/37)                                                         | The pointer layer: the bracket cursor (native I-beam in fields, "Classic cursor" opt-out), GRID's eyes, one effect per section, the tap ripple on touch screens; one shared pointer loop, each piece a lazy chunk ≤ 3 KB gz · 🛑 Checkpoint 3                                                   |
| 4     | [#38](https://github.com/vishalbg02/portfolio/pull/38)                                                         | Live products: Golden Verdict's "Try it live" window, the Virtual Tour live in its scene (loads and unloads with it, under a scroll shield), Talnio's install QR, LanSymphony's protocol simulation                                                                                             |
| 5     | this PR                                                                                                        | Hardening: an accessibility sweep (axe, WCAG 2.2 AA, every route at 390 and 1440), 44 px touch targets on tablets too, cross-device QA from 360 to 1920 px, visual baselines for the portrait, the photo and the simulation, this report, README                                                |

Details live next to the code: [README](../README.md), [PORTRAIT](PORTRAIT.md), [INTRO](INTRO.md),
[CURSOR](CURSOR.md), [MEDIA](MEDIA.md), [EMBEDDING-GOLDEN-VERDICT](EMBEDDING-GOLDEN-VERDICT.md),
[DESIGN-V4](DESIGN-V4.md).

## Numbers

|                                                       | V4 (`c226c20`)                | V5                                                                                  |
| ----------------------------------------------------- | ----------------------------- | ----------------------------------------------------------------------------------- |
| Home first-load JS (gzip, budget 170 KB)              | 161.7 KB                      | **164.3 KB**                                                                        |
| Intro engine (gzip, only while the intro plays)       | none (CSS only)               | 7.0 KB (budget 9 KB)                                                                |
| Lazy pointer pieces and the LanSymphony simulation    | none                          | 0.5–2.3 KB each (budget 3 KB)                                                       |
| Home HTML (gzip)                                      | 68.1 KB                       | 70.5 KB                                                                             |
| Home height at 1440 × 900, every island loaded        | 10,984 px (guard: ≤ 11,000)   | 10,986 px (same guard; reduced motion stacks the Work scenes: 12,076)               |
| Production Lighthouse, mobile (CI, 3 runs)            | 0.94 / 1 / 1 / 1              | **0.95 / 1 / 1 / 1** (after Phase 4, `7316ae5`)                                     |
| Local Lighthouse, home, mobile, median of 5 cold runs | 94 · LCP 3,061 ms · CLS 0     | **94 · LCP 3,065 ms** · CLS 0                                                       |
| Local Lighthouse, case studies, mobile, median of 5   | Talnio 93 · Golden Verdict 89 | Talnio 92 · Golden Verdict 89 (same machine, same day)                              |
| LCP element                                           | the hero headline             | the same: never the intro or the portrait canvas                                    |
| Unit tests                                            | 1,045                         | 1,107                                                                               |
| E2E tests (Playwright + axe)                          | 551                           | 608                                                                                 |
| Visual baselines                                      | the pages and the V4 frames   | + intro beats, cursor, LET'S BUILD at rest, the portrait, the photo, the simulation |
| GRID evaluation set (`tests/ai-evals.md`)             | 56                            | 56                                                                                  |

**On Lighthouse.** The plan lowered the home page's floor from 0.95 to 0.90, because a 5.6 s entrance costs Speed Index
on a cold mobile run (Lighthouse's device is a phone, and it sees the intro play). Measured at the Phase 2 gate, it cost
less than feared: the hero is painted under the cover from the first frame, so LCP did not move, and none of the four
agreed levers (a Speed-Index-aware palette, an earlier phone reveal, a shorter phone intro, phones short-only) was
needed. The intro never detects Lighthouse. CI holds the home page at ≥ 0.90 and a case study at ≥ 0.95
(`lighthouserc.json`), with Accessibility, Best Practices and SEO at ≥ 0.95 everywhere; production scores 1 on all three.
On this machine the case studies score below their CI floor in V4 and V5 alike (their LCP is the hero's phone capture); on Vercel they pass it on every merge.

## Decisions made during the build

- **No "key exchange" in LanSymphony** (D1): its code derives the same Fernet key on both peers from a shared
  passphrase with PBKDF2, so the simulation closes both locks at once and says so.
- **The Virtual Tour's chip says "click to take control"** (D2), not "drag to look around": the embedded page is a menu,
  and the 360° tour itself (SeekBeak) cannot be framed. Its sandbox now lets "Enter VR Tour" open SeekBeak in a tab.
- **One bracket frame around the whoami card and the console** (D3): one bracketed thing per screen.
- **Golden Verdict opens in a window** until its owner allows framing. Its live headers refuse framing twice
  (`X-Frame-Options: DENY` and `frame-ancestors 'none'`); the doc says what to change, and the site switches to the
  live embed by itself the day it can. Its repository was not touched.
- **Tests never reach real services.** An e2e run against a hand-started server once sent the contact form's test
  messages as real email (11 December). Tests now run only on a server with every key blank (`pnpm start:e2e`), and
  the tests that would reach email, AI or Redis skip themselves on any other server. The live sites are stubbed in the
  e2e fixture.
- **Tablets get 44 px touch targets too** (Phase 5): the top nav, the search button and the Stack map's chips were
  34–36 px on a 768 px touch screen.

## Still needs Vishal

Nothing here blocks the site; each one is hidden or labelled until it is filled in.

1. **Golden Verdict embedding**: if the client agrees, apply the two header changes in
   [EMBEDDING-GOLDEN-VERDICT](EMBEDDING-GOLDEN-VERDICT.md) on that site. The portfolio then loads it live by itself.
2. **Interview answers**: 12 questions, all empty. `pnpm interview` walks through them; at 3 answers the Interview mode
   appears in GRID.
3. **Case studies**: the "Why / Trade-off" lines are written from the properties of each technology, and some code
   snippets are labelled illustrations. Replace either with your own notes and code when you want to.
4. **Milestones**: the month Talnio launched on Google Play, for a launch pin on the activity calendar.
5. **/now**: a book or paper you are reading (hidden while empty).
6. **Email**: a verified Resend sender domain is still a purchase decision. No key values appear in this report, the
   logs or any PR.
