import AxeBuilder from "@axe-core/playwright";
import { type Page } from "@playwright/test";
import { dailyLevel, dayKey } from "@/lib/arcade/daily";
import { canLink, linkKey, route } from "@/lib/arcade/packet";
import { expect, test } from "./fixtures";
import { gotoHydrated, gotoReady, ownClient } from "./helpers";

const mockStatus = (page: Page) =>
  page.route("**/api/status", (r) => r.fulfill({ json: { checkedAt: "", statuses: {} } }));

const axe = async (page: Page, include: string) =>
  (
    await new AxeBuilder({ page })
      .include(include)
      .withTags(["wcag2a", "wcag2aa", "wcag21aa", "wcag22aa"])
      .analyze()
  ).violations.filter((v) => v.impact === "serious" || v.impact === "critical");

const DAY = 86_400_000;

function bestRoute(key: string): string[] {
  const level = dailyLevel(key);
  const usable = level.links.filter((l) => canLink(level, l)).map(([a, b]) => linkKey(a, b));
  const path = route(level, usable, false)!;
  return path.slice(1).map((id, i) => linkKey(path[i]!, id));
}

test.beforeEach(async ({ context }) => ownClient(context));

test.describe("Phase 7: reasons to come back @desktop", () => {
  test.use({ viewport: { width: 1440, height: 900 } });

  test("the daily route is solvable, keeps a streak, unlocks its secret and shares a result", async ({
    page,
    context,
  }) => {
    await context.grantPermissions(["clipboard-read", "clipboard-write"]);
    await mockStatus(page);
    await gotoReady(page, "/daily");
    const board = page.getByTestId("daily");
    const key = (await board.getAttribute("data-day"))!;
    expect(key).toBe(dayKey(Date.now()));
    await expect(page.getByTestId("daily-countdown")).toHaveText(/\d+[hms]/);
    for (const cable of bestRoute(key)) {
      await board.locator(`[data-link="${cable}"]`).focus();
      await page.keyboard.press("Enter");
    }
    await page.keyboard.press("s");
    await expect(board.locator("[data-packet-result]")).toContainText("3 of 3 stars");
    await expect(page.getByTestId("daily-streak")).toHaveText("1");
    await expect(page.getByText(/Found: Solved a daily route \(\d+\/20\)/)).toBeVisible();
    await board.getByRole("button", { name: "Share result" }).first().click();
    await expect(page.getByText("Result copied. Paste it anywhere.")).toBeVisible();
    const shared = await page.evaluate(() => navigator.clipboard.readText());
    expect(shared).toMatch(/^Packet Router daily #\d+/);
    expect(shared).toContain("★★★");
    expect(shared).toMatch(/\/daily$/);
    expect(await axe(page, "main")).toEqual([]);
  });

  test("a returning visitor is welcomed with what changed, offered to continue, and GRID says hello", async ({
    page,
  }) => {
    await mockStatus(page);
    await page.addInitScript((day) => {
      if (sessionStorage.getItem("seeded")) return;
      sessionStorage.setItem("seeded", "1");
      const last = Date.now() - 3 * day;
      localStorage.setItem(
        "visit:v1",
        JSON.stringify({
          first: last - day,
          last,
          count: 2,
          days: 2,
          place: { path: "/work/talnio", title: "Talnio" },
        }),
      );
    }, DAY);
    await gotoHydrated(page, "/");
    const welcome = page.getByTestId("welcome-back");
    await expect(welcome).toBeVisible({ timeout: 10_000 });
    await expect(welcome).toContainText("Your last visit was 3 days ago");
    await expect(welcome.getByRole("link", { name: /Continue: Talnio/ })).toHaveAttribute(
      "href",
      "/work/talnio",
    );
    await expect(welcome.getByRole("link", { name: /What's new in v/ })).toHaveAttribute(
      "href",
      "/changelog",
    );
    expect(await axe(page, '[data-testid="welcome-back"]')).toEqual([]);
    await page.keyboard.press("Escape");
    await expect(welcome).toBeHidden();
    await gotoHydrated(page, "/changelog");
    await expect(page.locator('[data-new="true"]').first()).toBeVisible();
    await gotoHydrated(page, "/");
    await expect(page.getByTestId("welcome-back")).toBeHidden();
  });

  test("a first visit shows no welcome and no new badges", async ({ page }) => {
    await mockStatus(page);
    await gotoHydrated(page, "/changelog");
    await page.waitForTimeout(1200);
    await expect(page.getByTestId("welcome-back")).toBeHidden();
    await expect(page.locator('[data-new="true"]')).toHaveCount(0);
  });

  test("shards hidden in sections join the collection, which shows hints, rewards and progress", async ({
    page,
  }) => {
    await mockStatus(page);
    await gotoReady(page, "/");
    const shard = page.locator('[data-shard="stack"]');
    await shard.scrollIntoViewIfNeeded();
    await shard.click();
    await expect(shard).toHaveAttribute("data-got", "true");
    await expect(page.getByText(/Found: Shard in Stack \(\d+\/20\)/)).toBeVisible();
    await page.evaluate(() => window.dispatchEvent(new CustomEvent("app:collection-open")));
    const dialog = page.getByRole("dialog", { name: /Collection/ });
    await expect(dialog).toBeVisible();
    await expect(dialog.getByRole("progressbar")).toBeVisible();
    await expect(dialog).toContainText("A constellation that never moves around");
    await expect(dialog.getByTestId("final-reward")).toBeVisible();
    expect(await axe(page, '[role="dialog"]')).toEqual([]);
  });

  test("the terminal hides a dotfile", async ({ page }) => {
    await mockStatus(page);
    await gotoReady(page, "/");
    await page.keyboard.press("~");
    const input = page.getByRole("dialog").getByRole("textbox");
    await expect(input).toBeFocused();
    await input.fill("ls -a");
    await page.keyboard.press("Enter");
    await expect(page.getByRole("dialog")).toContainText(".secret");
    await input.fill("cat .secret");
    await page.keyboard.press("Enter");
    await expect(page.getByText(/Found: Read a hidden file/)).toBeVisible();
    expect(await page.evaluate(() => localStorage.getItem("ach:v1"))).toContain("dotfile");
  });

  test("Mission Control shows real status with honest labels, and nothing about the visitor", async ({
    page,
  }) => {
    await gotoReady(page, "/mission");
    await expect(page.getByRole("heading", { level: 1, name: "Mission Control" })).toBeVisible();
    await expect(page.locator("[data-mc-site]").first()).toBeVisible();
    await expect(page.getByText("client site, handed over")).toBeVisible();
    await expect(page.getByText(/GRID today/)).toHaveCount(0);
    expect(await axe(page, "main")).toEqual([]);
  });

  test("the pixel wall rests safely when no shared store is configured", async ({ page }) => {
    await gotoReady(page, "/wall");
    await expect(page.getByTestId("wall-closed")).toBeVisible();
    const res = await page.request.post("/api/wall", { data: { x: 1, y: 1, c: 1 } });
    expect(res.status()).toBeGreaterThanOrEqual(400);
  });

  test("labs are labelled experiments; the regex tester and palette tool work", async ({ page }) => {
    await gotoReady(page, "/labs");
    await expect(page.getByText(/Experiment · /)).toHaveCount(3);
    await gotoReady(page, "/labs/regex");
    const pattern = page.getByLabel("Pattern");
    await pattern.fill("\\d+");
    await page.getByLabel("Test text").fill("a1 b22 c333");
    await expect(page.getByTestId("regex-count")).toContainText("3");
    await pattern.fill("(");
    await expect(page.getByTestId("regex-error")).toBeVisible();
    await gotoReady(page, "/labs/palette");
    await expect(page.getByText(/--[a-z]+-500/)).toBeVisible();
    expect(await axe(page, "main")).toEqual([]);
  });

  test("ambient mode opens from settings, traps focus and leaves with Escape", async ({ page }) => {
    await mockStatus(page);
    await gotoReady(page, "/");
    await page.evaluate(() => window.dispatchEvent(new CustomEvent("app:ambient-open")));
    const ambient = page.getByTestId("ambient");
    await expect(ambient).toBeVisible();
    await expect(ambient.getByRole("button", { name: /Soundscape off/ })).toBeVisible();
    expect(await axe(page, '[data-testid="ambient"]')).toEqual([]);
    await page.keyboard.press("Escape");
    await expect(ambient).toBeHidden();
  });

  test("the time-of-day tint and seasonal touches can be switched off", async ({ page }) => {
    await mockStatus(page);
    await page.addInitScript(() =>
      localStorage.setItem("prefs:v1", JSON.stringify({ tint: "off", season: "off" })),
    );
    await gotoHydrated(page, "/");
    const html = page.locator("html");
    await expect(html).toHaveAttribute("data-tint", "off");
    await expect(html).not.toHaveAttribute("data-season", /./);
  });
});

test.describe("Phase 7 on a phone @mobile", () => {
  test.use({ viewport: { width: 375, height: 812 }, hasTouch: true, isMobile: true });

  test("work, résumé and contact stay one tap away while the welcome shows", async ({ page }) => {
    await mockStatus(page);
    await page.addInitScript((day) => {
      const last = Date.now() - 2 * day;
      localStorage.setItem("visit:v1", JSON.stringify({ first: last, last, count: 1, days: 1, place: null }));
    }, DAY);
    await gotoHydrated(page, "/");
    await expect(page.getByTestId("welcome-back")).toBeVisible({ timeout: 10_000 });
    const nav = page.getByRole("navigation", { name: "Quick links" });
    for (const name of ["Work", "Résumé", "Contact"])
      await expect(nav.getByRole("link", { name })).toBeVisible();
    const shard = page.locator('[data-shard="now"]');
    await shard.scrollIntoViewIfNeeded();
    const box = (await shard.boundingBox())!;
    expect(Math.min(box.width, box.height)).toBeGreaterThanOrEqual(44);
  });

  test("the daily route and pixel wall fit a phone without sideways scrolling", async ({ page }) => {
    for (const path of ["/daily", "/wall", "/mission", "/labs/flow", "/changelog"]) {
      await gotoReady(page, path);
      expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(375);
    }
  });
});
