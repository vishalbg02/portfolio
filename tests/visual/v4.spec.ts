import { expect, test, type Page } from "@playwright/test";
import { loadEverything } from "./helpers";

/**
 * V4/V5 visual baselines (Linux CI only, like pages.spec.ts): one frame per beat of the opening sequence and the
 * hero, at 1440 and 390. The intro needs motion, so this file turns reduced motion off and freezes the whole sequence
 * at a chosen moment with the engine's test hook (`window.__intro.seek`: canvas and CSS together), which makes each
 * frame exact and repeatable.
 */
const SIZES = [
  { name: "1440", width: 1440, height: 900, isMobile: false },
  { name: "390", width: 390, height: 844, isMobile: true },
];
/** V5's opening sequence (docs/INTRO.md): one frame per beat, desktop and phone times (lib/intro/engine → BEATS). */
const FRAMES = [
  { name: "boot", ms: { "1440": 560, "390": 520 } },
  { name: "rain", ms: { "1440": 1700, "390": 1400 } },
  { name: "hi", ms: { "1440": 3300, "390": 2800 } },
  { name: "grid", ms: { "1440": 4300, "390": 3650 } },
  { name: "hand-over", ms: { "1440": 5050, "390": 4300 } },
];

// One moment for every run: the hero's availability line and other time-of-day text (IST) change with the clock, and
// a baseline recorded at night must match a check run at noon.
test.beforeEach(async ({ page }) => {
  await page.clock.setFixedTime(new Date("2026-06-15T06:30:00Z")); // 12:00 IST
});

async function status(page: Page) {
  await page.route("**/api/status", (r) =>
    r.fulfill({ json: { checkedAt: "2026-01-01T00:00:00.000Z", statuses: {} } }),
  );
}

for (const size of SIZES) {
  test.describe(`@${size.name}`, () => {
    test.use({
      viewport: { width: size.width, height: size.height },
      isMobile: size.isMobile,
      hasTouch: size.isMobile,
      reducedMotion: "no-preference",
    });

    for (const frame of FRAMES) {
      test(`intro: ${frame.name}`, async ({ page }) => {
        await status(page);
        await page.goto("/", { waitUntil: "domcontentloaded" });
        // the hero's own canvases (trail, portrait) mount lazily, sometimes before this frame and sometimes after:
        // the frames are about the intro, so leave them out
        await page.addStyleTag({ content: "canvas:not(#intro canvas) { display: none !important; }" });
        await page.evaluate(() => document.fonts.ready);
        // the engine has taken the stage: freeze the canvas and every CSS animation at the same moment
        await page.waitForFunction(() => document.documentElement.hasAttribute("data-intro-fx"));
        await page.evaluate(
          (ms) => (window as Window & { __intro?: { seek: (n: number) => void } }).__intro!.seek(ms),
          frame.ms[size.name as "1440" | "390"],
        );
        await page.waitForTimeout(250); // the worker draws the frozen frame
        expect(await page.evaluate(() => document.documentElement.dataset.intro)).toBe("play");
        await expect(page.getByRole("button", { name: /skip intro/i })).toBeVisible();
        await expect(page).toHaveScreenshot(`intro-v5-${frame.name}-${size.name}.png`, {
          // "allow": seek has already frozen every animation. The default ("disabled") would fast-forward the
          // overlay's safety timers to their end and photograph the bare hero instead of the frame.
          animations: "allow",
          maxDiffPixelRatio: 0.01,
          mask: [page.locator("[data-visual-mask]")],
        });
      });
    }

    test("hero, after the intro", async ({ page }) => {
      await page.emulateMedia({ reducedMotion: "reduce" }); // the hero's final state, nothing moving
      await status(page);
      await page.goto("/");
      await page.evaluate(() => document.fonts.ready);
      await page.mouse.move(0, 0);
      await expect(page).toHaveScreenshot(`hero-${size.name}.png`, {
        animations: "disabled",
        maxDiffPixelRatio: 0.01,
        mask: [page.locator("[data-visual-mask]"), page.locator("canvas"), page.getByRole("status")],
      });
    });

    for (const run of [false, true]) {
      test(`meet grid: ${run ? "after a tile run" : "idle"}`, async ({ page }) => {
        test.skip(run && size.isMobile, "on a phone a tile opens the full-screen sheet (covered by e2e)");
        await page.emulateMedia({ reducedMotion: "reduce" });
        await status(page);
        await page.goto("/");
        await page.evaluate(() => document.fonts.ready);
        await loadEverything(page);
        const section = page.locator("#ask");
        await section.locator("[data-grid-inline]").scrollIntoViewIfNeeded();
        await expect(section.getByRole("log", { name: /Conversation/ })).toBeVisible();
        await loadEverything(page);
        if (run) {
          // a router tile: the same answer every time, no model
          await section.getByRole("link", { name: /^Shows projects/ }).click();
          const log = section.getByRole("log", { name: /Conversation/ });
          await expect(log.locator('[data-grid-card="project"]')).toBeVisible();
          await expect(section.locator("[data-pipeline]")).toHaveAttribute("data-running", "false");
        }
        await page.mouse.move(0, 0);
        // The whole section must fit in the viewport: a screenshot taller than the viewport is captured "beyond" it,
        // which on the emulated phone re-lays the page out and shifted the shot by ~216 px (it began mid-face). The
        // sticky site nav and the dock would sit on top of the section, so they are hidden for the picture (only those: the
        // section's own heading is a <header> too).
        const { height } = await section.boundingBox().then((b) => b!);
        await page.setViewportSize({ width: size.width, height: Math.ceil(height) + 200 });
        await page.addStyleTag({
          content: "header[data-scrolled], nav[aria-label='Quick links'] { visibility: hidden !important; }",
        });
        await loadEverything(page);
        // place the section 100 px below the top, wholly inside the viewport (scrollIntoViewIfNeeded leaves a section
        // that is already partly visible where it is, and the shot then reaches beyond the viewport again)
        await section.evaluate((el) =>
          window.scrollTo(0, el.getBoundingClientRect().top + window.scrollY - 100),
        );
        await expect
          .poll(() => section.evaluate((el) => el.getBoundingClientRect().bottom <= window.innerHeight))
          .toBe(true);
        await expect(section).toHaveScreenshot(`meet-grid-${run ? "run" : "idle"}-${size.name}.png`, {
          animations: "disabled",
          maxDiffPixelRatio: 0.01,
          mask: [page.locator("[data-visual-mask]"), page.locator("canvas"), section.locator("img, video")],
        });
      });
    }
  });
}

// V5 · Phase 3 (docs/CURSOR.md): the signature cursor bracketing a button, and LET'S BUILD back at rest after the
// pointer has pushed its squares (the canvas gone, the SVG exactly as before). Desktop only: phones have neither.
test.describe("@1440 pointer layer", () => {
  test.use({ viewport: { width: 1440, height: 900 }, reducedMotion: "no-preference" });

  test.beforeEach(async ({ page }) => {
    await status(page);
    await page.addInitScript(() => {
      sessionStorage.setItem("intro:v2", "1");
      localStorage.setItem("intro:seen", String(Date.now()));
    });
    await page.goto("/", { waitUntil: "networkidle" });
    await page.evaluate(() => document.fonts.ready);
  });

  test("cursor: brackets on a button", async ({ page }) => {
    // the hero's trail lights squares wherever the pointer goes: hide it (a mask would cover the cursor too)
    await page.addStyleTag({ content: '[data-testid="hero-trail"] { visibility: hidden !important; }' });
    await page.mouse.move(300, 300);
    await expect(page.getByTestId("signature-cursor")).toHaveCSS("opacity", "1");
    const b = (await page.getByRole("link", { name: "View work" }).first().boundingBox())!;
    await page.mouse.move(b.x + b.width / 2, b.y + b.height / 2, { steps: 4 });
    await expect(page.getByTestId("signature-cursor")).toHaveAttribute("data-state", "target");
    await page.waitForTimeout(600); // the corners ease onto the edges
    await expect(page).toHaveScreenshot("cursor-brackets-1440.png", {
      clip: { x: b.x - 24, y: b.y - 24, width: b.width + 48, height: b.height + 48 },
    });
  });

  test("effects at rest: LET'S BUILD after the pointer has passed", async ({ page }) => {
    const banner = page.locator(".px-banner");
    await banner.scrollIntoViewIfNeeded();
    await page.waitForTimeout(1200); // the Reveal lights the squares
    const b = (await banner.boundingBox())!;
    await page.mouse.move(b.x + b.width * 0.3, b.y + b.height / 2, { steps: 6 });
    await expect(banner).toHaveAttribute("data-px-live", "");
    await page.mouse.move(4, 4, { steps: 2 });
    await expect(banner).not.toHaveAttribute("data-px-live", { timeout: 3000 });
    await expect(banner).toHaveScreenshot("lets-build-rest-1440.png", { animations: "disabled" });
  });
});

// V5 · Phase 5: the pieces the page shots leave out. The hero shot masks every canvas, so the whoami card's pixel
// portrait (and the photo it reveals) get their own baselines; and LanSymphony's protocol simulation, connected.
for (const size of SIZES) {
  test.describe(`@${size.name} whoami card`, () => {
    test.use({
      viewport: { width: size.width, height: size.height },
      isMobile: size.isMobile,
      hasTouch: size.isMobile,
      reducedMotion: "reduce",
    });

    test("the pixel portrait", async ({ page }) => {
      await status(page);
      await page.goto("/");
      await page.evaluate(() => document.fonts.ready);
      const card = page.getByTestId("whoami-card");
      const canvas = page.locator("[data-whoami-portrait] canvas");
      await expect.poll(() => canvas.evaluate((c: HTMLCanvasElement) => c.width !== 300)).toBe(true);
      // the phone's dock is fixed to the bottom of the screen, over the card: leave it out of the picture
      await page.addStyleTag({ content: "nav[aria-label='Quick links'] { visibility: hidden !important; }" });
      await page.mouse.move(0, 0);
      await expect(card).toHaveScreenshot(`whoami-pixel-${size.name}.png`, {
        animations: "disabled",
        maxDiffPixelRatio: 0.01,
        mask: [card.locator("[data-visual-mask]"), card.getByRole("status")],
      });
    });
  });
}

test.describe("@1440 V5 reveal and products", () => {
  test.use({ viewport: { width: 1440, height: 900 } });

  test("whoami card: the photo, pinned", async ({ page }) => {
    let photoLoaded = false;
    page.on("response", (r) => {
      if (/\/media\/portrait\/photo-\dx\.(avif|webp)$/.test(r.url()) && r.ok()) photoLoaded = true;
    });
    await page.emulateMedia({ reducedMotion: "reduce" });
    await status(page);
    await page.goto("/");
    await page.evaluate(() => document.fonts.ready);
    const portrait = page.locator("[data-whoami-portrait]");
    await expect
      .poll(() => portrait.locator("canvas").evaluate((c: HTMLCanvasElement) => c.width !== 300))
      .toBe(true);
    await portrait.click();
    await expect(portrait).toHaveAttribute("data-revealed", "true");
    // the photo is drawn into the canvas (no <img>), and may have been fetched early, at idle: wait until it arrived
    await expect.poll(() => photoLoaded).toBe(true);
    await page.mouse.move(0, 0);
    await page.waitForTimeout(400); // the squares have flipped away
    await expect(page.getByTestId("whoami-card")).toHaveScreenshot("whoami-photo-1440.png", {
      animations: "disabled",
      maxDiffPixelRatio: 0.01,
      mask: [page.getByTestId("whoami-card").getByRole("status")],
    });
  });

  test("LanSymphony: the simulation, both pairs connected", async ({ page }) => {
    await page.emulateMedia({ reducedMotion: "no-preference" });
    await status(page);
    await page.addInitScript(() => {
      sessionStorage.setItem("intro:v2", "1");
      localStorage.setItem("intro:seen", String(Date.now()));
      localStorage.setItem("cursor:v1", "classic");
    });
    await page.goto("/", { waitUntil: "networkidle" });
    await page.evaluate(() => document.fonts.ready);
    const y = await page.evaluate(() => {
      const pin = document.querySelector(".work-pin")!;
      const stick = document.querySelector(".work-stick")!;
      return (
        pin.getBoundingClientRect().top +
        window.scrollY -
        56 +
        (2.5 / 4) * (pin.clientHeight - stick.clientHeight)
      );
    });
    await page.evaluate((top) => window.scrollTo(0, top), y);
    await expect(page.locator(".scene[data-active]")).toHaveAttribute("data-project", "lansymphony", {
      timeout: 8000,
    });
    // hold the beats (they advance by themselves once the pointer leaves the media)
    await page.getByRole("button", { name: "Pause the screens" }).click();
    const sim = page.locator(".scene[data-active] .beat[data-active] [data-lan-sim]");
    await expect(sim).toBeVisible({ timeout: 8000 });
    await sim.getByRole("button", { name: "Connect A and B" }).click();
    await sim.getByRole("button", { name: "Connect C and D" }).click();
    await expect(sim).toHaveAttribute("data-links", "AB CD");
    await page.mouse.move(4, 4);
    await page.waitForTimeout(300);
    // the rings and packets loop: stop them at their first frame. Not `animations: "disabled"`: that finishes the
    // beat's tick too, whose end moves the stage on to the next beat. A clip, not an element shot: that would scroll the
    // element into view, and on the pinned stage scrolling changes the scene.
    await page.addStyleTag({ content: ".lan-ring, .lan-packet-body { animation: none !important; }" });
    const b = (await sim.boundingBox())!;
    await expect(page).toHaveScreenshot("lansim-connected-1440.png", {
      animations: "allow",
      maxDiffPixelRatio: 0.01,
      clip: { x: b.x, y: b.y, width: b.width, height: b.height },
    });
  });
});
