import AxeBuilder from "@axe-core/playwright";
import { type Page } from "@playwright/test";
import { expect, test } from "./fixtures";
import { settleAnimations } from "./helpers";

const hero = (page: Page) => page.locator("section[aria-labelledby='hero-title']");

const mockStatus = (page: Page) => {
  const at = new Date().toISOString();
  return page.route("**/api/status", (route) =>
    route.fulfill({
      json: {
        checkedAt: at,
        statuses: {
          "golden-verdict": { slug: "golden-verdict", state: "live", latencyMs: 1063, checkedAt: at },
          talnio: { slug: "talnio", state: null, latencyMs: null, checkedAt: at },
          lansymphony: { slug: "lansymphony", state: null, latencyMs: null, checkedAt: at },
          "virtual-tour": { slug: "virtual-tour", state: "degraded", latencyMs: 2100, checkedAt: at },
        },
      },
    }),
  );
};

const litPixels = (page: Page) =>
  page.getByTestId("hero-field").evaluate((c: HTMLCanvasElement) => {
    const d = c.getContext("2d")!.getImageData(0, 0, c.width, c.height).data;
    let n = 0;
    for (let i = 3; i < d.length; i += 4) if (d[i]) n++;
    return n;
  });

test.describe("hero", () => {
  test("is fully readable with JavaScript disabled", async ({ browser }) => {
    const context = await browser.newContext({ javaScriptEnabled: false });
    const page = await context.newPage();
    await page.goto("/");
    await expect(page.getByRole("heading", { level: 1 })).toContainText("Vishal B G");
    await expect(page.getByText("Full-stack developer turning ideas into products")).toBeVisible();
    await expect(page.getByRole("link", { name: "View work" })).toBeVisible();
    await expect(hero(page).getByRole("link", { name: /résumé/i })).toHaveAttribute("href", "/resume.pdf");
    const chooser = page.getByRole("navigation", { name: "I'm here to" });
    await expect(chooser.getByRole("link", { name: "hire" })).toHaveAttribute("href", "/recruiter");
    await expect(chooser.getByRole("link", { name: "read the code" })).toHaveAttribute("href", "/work");
    await expect(hero(page).locator("img[alt='Vishal B G']")).toBeVisible();
    await expect(page.getByTestId("live-status")).toContainText("status --live");
    await context.close();
  });

  test("shows a visitor-local greeting after hydration", async ({ page }) => {
    await page.goto("/");
    await expect(page.getByText(/Good (morning|afternoon|evening)|Up late\?/)).toBeVisible();
  });

  test("mounts the pixel field after idle and the pixels move away from the pointer", async ({ page }) => {
    await page.goto("/");
    const canvas = page.getByTestId("hero-field");
    await expect(canvas).toBeAttached({ timeout: 5000 });
    await expect.poll(() => litPixels(page)).toBeGreaterThan(0);
    const box = (await page.locator("[data-portrait-frame]").boundingBox())!;
    const snapshot = () => canvas.evaluate((c: HTMLCanvasElement) => c.toDataURL());
    await page.waitForTimeout(3200);
    const before = await snapshot();
    await page.mouse.move(box.x + box.width / 2, box.y + box.height / 2, { steps: 4 });
    await page.waitForTimeout(120);
    expect(await snapshot()).not.toBe(before);
  });

  test("clicking the portrait switches between the photo and its pixel version", async ({ page }) => {
    await page.goto("/");
    const frame = page.locator("[data-portrait-frame]");
    await frame.click();
    await expect(frame).toHaveAttribute("aria-pressed", "true");
    await expect(frame).toHaveAttribute("data-pixel", "");
    await frame.click();
    await expect(frame).toHaveAttribute("aria-pressed", "false");
    await page.mouse.move(0, 0);
    await expect(frame).not.toHaveAttribute("data-pixel");
  });

  test("does not mount the field under prefers-reduced-motion", async ({ browser }) => {
    const context = await browser.newContext({ reducedMotion: "reduce" });
    const page = await context.newPage();
    await page.goto("/");
    await page.waitForTimeout(2600);
    await expect(page.getByTestId("hero-field")).toHaveCount(0);
    await context.close();
  });

  test("hero has no serious axe violations", async ({ page }) => {
    await page.goto("/");
    await expect(page.getByText(/Good (morning|afternoon|evening)|Up late\?/)).toBeVisible();
    await settleAnimations(page);
    const results = await new AxeBuilder({ page })
      .include("section[aria-labelledby='hero-title']")
      .withTags(["wcag2a", "wcag2aa", "wcag21aa", "wcag22aa"])
      .analyze();
    expect(results.violations.filter((v) => v.impact === "serious" || v.impact === "critical")).toEqual([]);
  });

  test("fits at 320, 360, 768, 1280 and 1920 without horizontal scroll (with live statuses rendered)", async ({
    page,
  }) => {
    await mockStatus(page);
    for (const width of [320, 360, 768, 1280, 1920]) {
      await page.setViewportSize({ width, height: 800 });
      await page.goto("/");
      await expect(page.getByText("Live · 1063 ms").first()).toBeVisible();
      const overflow = await page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth);
      expect(overflow, `horizontal overflow at ${width}px`).toBeLessThanOrEqual(0);
    }
  });

  test("the tagline never runs into the portrait column (1024–1920)", async ({ page }) => {
    await mockStatus(page);
    for (const width of [1024, 1100, 1280, 1920]) {
      await page.setViewportSize({ width, height: 800 });
      await page.goto("/");
      await expect(page.getByText("Live · 1063 ms").first()).toBeVisible();
      const { textRight, frameLeft, statusRight } = await page.evaluate(() => {
        const section = document.querySelector("section[aria-labelledby='hero-title']")!;
        const tagline = section.querySelector("h1 + p")!.getBoundingClientRect();
        const frame = section.querySelector("[data-portrait-frame]")!.getBoundingClientRect();
        const status = section.querySelector("[data-testid='live-status']")!.getBoundingClientRect();
        return { textRight: tagline.right, frameLeft: frame.left, statusRight: status.right };
      });
      expect(textRight, `tagline overlaps the portrait at ${width}px`).toBeLessThanOrEqual(frameLeft);
      expect(statusRight, `status leaves the viewport at ${width}px`).toBeLessThanOrEqual(width);
    }
  });
});
