import { readFileSync } from "node:fs";
import AxeBuilder from "@axe-core/playwright";
import { type Page } from "@playwright/test";
import { expect, test } from "./fixtures";
import { gotoHydrated, gotoReady, loadIslands, ownClient, settleAnimations } from "./helpers";

/**
 * V5 · Phase 1: Vishal's pixel portrait (docs/PORTRAIT.md) in the hero's whoami card (with the photo reveal), the
 * terminal's `whoami`, GRID's brief and the Contact section.
 */
const ascii = JSON.parse(readFileSync("generated/portrait-ascii.json", "utf8")) as {
  wide: string[];
  narrow: string[];
};
const mockStatus = (page: Page) =>
  page.route("**/api/status", (r) =>
    r.fulfill({ json: { checkedAt: new Date().toISOString(), statuses: {} } }),
  );
const axe = async (page: Page) => {
  await settleAnimations(page);
  return (
    await new AxeBuilder({ page }).withTags(["wcag2a", "wcag2aa", "wcag21aa", "wcag22aa"]).analyze()
  ).violations.filter((v) => v.impact === "serious" || v.impact === "critical");
};
const card = (page: Page) => page.getByTestId("whoami-card");
const portrait = (page: Page) => page.locator("[data-whoami-portrait]");
/** The canvas has drawn once its backing store is sized (it starts at the default 300 × 150). */
const drawn = (page: Page) =>
  expect
    .poll(() =>
      portrait(page)
        .locator("canvas")
        .evaluate((c: HTMLCanvasElement) => c.width !== 300),
    )
    .toBe(true);

test.beforeEach(async ({ context }) => ownClient(context));

for (const size of [
  { name: "desktop", viewport: { width: 1440, height: 900 }, isMobile: false },
  { name: "phone", viewport: { width: 390, height: 844 }, isMobile: true },
]) {
  test.describe(`whoami card @${size.name}`, () => {
    test.use({ viewport: size.viewport, isMobile: size.isMobile, hasTouch: size.isMobile });

    test("draws the portrait in a reserved box: the headline stays the LCP and nothing shifts", async ({
      page,
    }) => {
      await mockStatus(page);
      await page.goto("/");
      await expect(card(page)).toBeVisible();
      await expect(card(page)).toContainText("Vishal B G");
      await drawn(page);
      await expect(portrait(page).locator("canvas")).toHaveAttribute("aria-label", "Vishal B G");
      const m = await page.evaluate(
        () =>
          new Promise<{ lcp: string; cls: number }>((done) => {
            let el: Element | null = null;
            let cls = 0;
            new PerformanceObserver((l) => {
              for (const e of l.getEntries())
                el = (e as PerformanceEntry & { element?: Element }).element ?? el;
            }).observe({ type: "largest-contentful-paint", buffered: true });
            new PerformanceObserver((l) => {
              for (const e of l.getEntries() as Array<
                PerformanceEntry & { value: number; hadRecentInput: boolean }
              >)
                if (!e.hadRecentInput) cls += e.value;
            }).observe({ type: "layout-shift", buffered: true });
            setTimeout(() => done({ lcp: el ? `${el.tagName}.${el.className}` : "none", cls }), 400);
          }),
      );
      expect(m.lcp).not.toMatch(/CANVAS|whoami/i);
      expect(m.cls).toBeLessThan(0.05);
    });

    test("one bracket frame holds the card and the console", async ({ page }) => {
      await mockStatus(page);
      await page.goto("/");
      const brackets = page.locator("section[aria-labelledby='hero-title'] .brackets");
      await expect(brackets).toHaveCount(1);
      await expect(brackets.getByTestId("whoami-card")).toBeVisible();
      await expect(brackets.getByTestId("ship-console")).toBeVisible();
    });
  });
}

test.describe("photo reveal", () => {
  test.use({ viewport: { width: 1440, height: 900 } });

  test("hover shows the photo and leaving brings the squares back; click pins it, Esc unpins", async ({
    page,
  }) => {
    await mockStatus(page);
    const photo = page.waitForResponse((r) => /\/media\/portrait\/photo-\dx\.(avif|webp)$/.test(r.url()));
    await gotoReady(page, "/");
    await drawn(page);
    await portrait(page).hover();
    await expect(portrait(page)).toHaveAttribute("data-revealed", "true");
    expect((await photo).status()).toBe(200);
    await page.mouse.move(0, 0);
    await expect(portrait(page)).not.toHaveAttribute("data-revealed");

    await portrait(page).click();
    await expect(portrait(page)).toHaveAttribute("aria-pressed", "true");
    await page.mouse.move(0, 0);
    await expect(portrait(page)).toHaveAttribute("data-revealed", "true");
    await page.keyboard.press("Escape");
    await expect(portrait(page)).toHaveAttribute("aria-pressed", "false");
    await expect(portrait(page)).not.toHaveAttribute("data-revealed");
  });

  test("keyboard: focus shows it, Enter pins it, and the card passes axe both ways", async ({ page }) => {
    await mockStatus(page);
    await gotoReady(page, "/");
    await drawn(page);
    expect(await axe(page)).toEqual([]);
    await portrait(page).focus();
    await page.keyboard.press("Enter");
    await expect(portrait(page)).toHaveAttribute("aria-pressed", "true");
    await expect(portrait(page)).toHaveAccessibleName(/Vishal B G/);
    expect(await axe(page)).toEqual([]);
  });
});

test.describe("photo reveal @phone", () => {
  test.use({ viewport: { width: 390, height: 844 }, isMobile: true, hasTouch: true });

  test("a tap shows the photo and a second tap puts the squares back", async ({ page }) => {
    await mockStatus(page);
    await gotoReady(page, "/");
    await drawn(page);
    await portrait(page).tap();
    await expect(portrait(page)).toHaveAttribute("aria-pressed", "true");
    await expect(portrait(page)).toHaveAttribute("data-revealed", "true");
    await portrait(page).tap();
    await expect(portrait(page)).toHaveAttribute("aria-pressed", "false");
    await expect(portrait(page)).not.toHaveAttribute("data-revealed");
    const box = (await portrait(page).boundingBox())!;
    expect(box.width).toBeGreaterThanOrEqual(44); // a comfortable tap target
  });
});

test.describe("the portrait elsewhere", () => {
  test.use({ viewport: { width: 1280, height: 900 } });

  test("the hero terminal's whoami prints the 24-column ASCII portrait, hidden from screen readers", async ({
    page,
  }) => {
    await mockStatus(page);
    await gotoReady(page, "/");
    const prompt = page
      .locator("section[aria-labelledby='hero-title']")
      .getByRole("textbox", { name: "Terminal command" });
    await prompt.fill("whoami");
    await prompt.press("Enter");
    const log = page.getByRole("log", { name: "Terminal output" });
    await expect(log).toContainText("Vishal B G — Full Stack Developer");
    const art = log.locator("p[aria-hidden='true']");
    await expect(art).toHaveCount(ascii.narrow.length);
    expect(await art.first().textContent()).toBe(ascii.narrow[0]);
    // the face is read from its first row: the log scrolls to where the output starts, not to its end
    await expect(art.first()).toBeInViewport();
    const within = await art.first().evaluate((el) => {
      const row = el.getBoundingClientRect();
      const box = el.closest("[role=log]")!.getBoundingClientRect();
      return row.top >= box.top && row.bottom <= box.bottom;
    });
    expect(within).toBe(true);
  });

  test("GRID's brief shows the portrait when asked who Vishal is", async ({ page }) => {
    await mockStatus(page);
    await gotoHydrated(page, "/");
    const section = page.locator("#ask");
    await section.locator("[data-grid-inline]").scrollIntoViewIfNeeded();
    await section.getByRole("textbox", { name: "Ask GRID" }).fill("Who is Vishal?");
    await section.getByRole("textbox", { name: "Ask GRID" }).press("Enter");
    const brief = section.locator('[data-grid-card="brief"]');
    await expect(brief).toBeVisible();
    await expect(brief.getByRole("img", { name: "Vishal B G" })).toBeVisible();
    // the brief is taller than the log: it is shown from its top (the portrait and the question), not its end
    await expect
      .poll(() =>
        brief.getByRole("img", { name: "Vishal B G" }).evaluate((el) => {
          const img = el.getBoundingClientRect();
          const box = el.closest("[role=log]")!.getBoundingClientRect();
          return img.top >= box.top && img.bottom <= box.bottom;
        }),
      )
      .toBe(true);
    await expect(section.locator("[data-asked]").last()).toBeInViewport();
  });

  test("Contact shows a 40 px pixel avatar beside Message Vishal", async ({ page }) => {
    await mockStatus(page);
    await gotoHydrated(page, "/");
    await loadIslands(page);
    const contact = page.locator("#contact");
    const avatar = contact.getByRole("img", { name: "Vishal B G" });
    await expect(avatar).toBeVisible();
    expect((await avatar.boundingBox())!.width).toBe(40);
    const button = contact.getByRole("button", { name: /Message Vishal/ });
    const a = (await avatar.boundingBox())!;
    const b = (await button.boundingBox())!;
    expect(Math.abs(a.y + a.height / 2 - (b.y + b.height / 2))).toBeLessThan(6); // on one row
  });
});
