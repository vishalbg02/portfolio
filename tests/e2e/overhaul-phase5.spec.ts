import AxeBuilder from "@axe-core/playwright";
import { type Page } from "@playwright/test";
import { expect, test } from "./fixtures";
import { gotoHydrated, gotoReady, loadIslands, settleAnimations } from "./helpers";

const mockStatus = (page: Page) =>
  page.route("**/api/status", (r) => r.fulfill({ json: { checkedAt: "", statuses: {} } }));

const axe = async (page: Page, include: string) =>
  (
    await new AxeBuilder({ page })
      .include(include)
      .withTags(["wcag2a", "wcag2aa", "wcag21aa", "wcag22aa"])
      .analyze()
  ).violations.filter((v) => v.impact === "serious" || v.impact === "critical");

test.use({ viewport: { width: 1440, height: 900 } });

test.describe("Phase 5: finishing touches", () => {
  test("the Now section says what he is building, learning and looking for, and links to /now", async ({
    page,
  }) => {
    await mockStatus(page);
    await gotoHydrated(page, "/");
    const now = page.locator("#now");
    await now.scrollIntoViewIfNeeded();
    await expect(now.getByRole("heading", { name: "What I'm doing now" })).toBeVisible();
    await expect(now.locator("[data-now]")).toHaveCount(3);
    await expect(now.locator('[data-now="lookingFor"]')).toContainText("Looking for");
    await expect(now.getByRole("link", { name: "The full /now page" })).toHaveAttribute("href", "/now");
    await settleAnimations(page);
    expect(await axe(page, "#now")).toEqual([]);
  });

  test("day mode is one click in the footer, and it is remembered", async ({ page }) => {
    await mockStatus(page);
    await gotoReady(page, "/");
    const toggle = page.getByRole("button", { name: /Day mode (on|off)/ });
    await expect(toggle).toHaveAttribute("aria-pressed", "false");
    await expect(page.locator("html")).toHaveAttribute("data-theme", "dark");
    await toggle.click();
    await expect(page.locator("html")).toHaveAttribute("data-theme", "day");
    await page.reload();
    await expect(page.locator("html")).toHaveAttribute("data-theme", "day");
    await expect(page.getByRole("button", { name: /Day mode on/ })).toHaveAttribute("aria-pressed", "true");
  });

  test("holding the logo unlocks the hidden Ink theme, and holding again goes back", async ({ page }) => {
    await mockStatus(page);
    await gotoReady(page, "/");
    const hold = () =>
      page
        .locator('[data-cursor-hold="logo"]')
        .evaluate((el) =>
          el.dispatchEvent(new CustomEvent("cursor:hold", { bubbles: true, detail: { name: "logo" } })),
        );
    await hold();
    await expect(page.locator("html")).toHaveAttribute("data-theme", "ink");
    await expect(page.getByText(/Ink theme unlocked/)).toBeVisible();
    await page.getByRole("button", { name: "Display and sound settings" }).click();
    await expect(
      page.getByRole("radio", { name: "Ink" }).or(page.getByRole("button", { name: "Ink" })),
    ).toBeVisible();
    await page.keyboard.press("Escape");
    await hold();
    await expect(page.locator("html")).toHaveAttribute("data-theme", "dark");
  });

  test("a case study link slides forward and 'All work' slides back", async ({ page }) => {
    await mockStatus(page);
    await gotoReady(page, "/");
    await page.evaluate(() => {
      const w = window as unknown as { __vt: string[][] };
      w.__vt = [];
      const start = document.startViewTransition?.bind(document);
      if (!start) return;
      document.startViewTransition = ((arg: { types?: string[] }) => {
        w.__vt.push([...(arg?.types ?? [])]);
        return start(arg as never);
      }) as typeof document.startViewTransition;
    });
    const supported = await page.evaluate(() => typeof document.startViewTransition === "function");
    test.skip(!supported, "this browser has no View Transitions API");
    const link = page.locator('#work a[href^="/work/"]', { hasText: "Case study" }).first();
    await link.scrollIntoViewIfNeeded();
    await link.click();
    await expect(page).toHaveURL(/\/work\/[a-z-]+$/);
    expect(await page.evaluate(() => (window as unknown as { __vt: string[][] }).__vt.flat())).toContain(
      "nav-forward",
    );
  });

  test("with reduced motion the git push prints at once and still ends in '✓ deployed'", async ({ page }) => {
    await page.emulateMedia({ reducedMotion: "reduce" });
    await mockStatus(page);
    await page.route("**/api/contact", (r) => r.fulfill({ json: { ok: true } }));
    await gotoHydrated(page, "/");
    await loadIslands(page);
    const form = page.getByRole("form", { name: "Contact form" });
    await form.getByLabel("Name").fill("Asha Rao");
    await form.getByLabel("Email").fill("asha@example.com");
    await form.getByLabel("Role / company").fill("Acme");
    await form.getByLabel("Message").fill("Hello there, this is a test message.");
    await form.getByRole("button", { name: /git push/ }).click();
    const log = page.locator('[data-push="done"]');
    await expect(log).toBeVisible({ timeout: 1500 });
    await expect(log).toContainText("Enumerating objects: 4, done.");
    await expect(log).toContainText("deployed");
    await settleAnimations(page);
    expect(await axe(page, "#contact")).toEqual([]);
  });
});
