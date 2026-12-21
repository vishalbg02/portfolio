import AxeBuilder from "@axe-core/playwright";
import { type Page } from "@playwright/test";
import { expect, test } from "./fixtures";
import { gotoHydrated, gotoReady, ownClient, settleAnimations } from "./helpers";

const mockStatus = (page: Page) =>
  page.route("**/api/status", (r) => r.fulfill({ json: { checkedAt: "", statuses: {} } }));

const axe = async (page: Page, include: string) =>
  (
    await new AxeBuilder({ page })
      .include(include)
      .withTags(["wcag2a", "wcag2aa", "wcag21aa", "wcag22aa"])
      .analyze()
  ).violations.filter((v) => v.impact === "serious" || v.impact === "critical");

const overlay = (page: Page) => page.locator("[data-arcade-overlay]");

async function openFromHub(page: Page, game: string) {
  await mockStatus(page);
  await gotoReady(page, "/arcade");
  await page.locator(`main [data-game-card="${game}"]`).click();
  await expect(overlay(page).locator(`[data-game="${game}"]`)).toBeVisible();
}

test.beforeEach(async ({ context }) => ownClient(context));

test.describe("Phase 6: the arcade @desktop", () => {
  test.use({ viewport: { width: 1440, height: 900 } });

  test("the arcade page lists five games with previews and unplayed badges, and loads no game code", async ({
    page,
  }) => {
    const scripts: string[] = [];
    page.on("request", (r) => {
      if (r.resourceType() === "script") scripts.push(r.url());
    });
    await mockStatus(page);
    await gotoHydrated(page, "/arcade");
    await expect(page.getByRole("heading", { level: 1, name: "The arcade" })).toBeVisible();
    const cards = page.locator("main [data-game-card]");
    await expect(cards).toHaveCount(5);
    await expect(page.locator("main [data-preview]")).toHaveCount(5);
    await expect(cards.filter({ hasText: "Unplayed" })).toHaveCount(5);
    await expect(
      page.getByRole("navigation", { name: "Primary" }).getByRole("link", { name: "Arcade" }),
    ).toHaveAttribute("href", "/arcade");
    await settleAnimations(page);
    expect(await axe(page, "main")).toEqual([]);
    const before = scripts.length;
    await page.waitForTimeout(300);
    expect(scripts.slice(before)).toEqual([]);
  });

  test("a game opens over the page with focus inside, locks scrolling, pauses on Esc and returns focus on close", async ({
    page,
  }) => {
    await openFromHub(page, "typing");
    await expect(overlay(page).getByRole("button", { name: "Start" })).toBeFocused();
    await expect(page.locator("body")).toHaveAttribute("data-scroll-locked", /.*/);
    await overlay(page).getByRole("button", { name: "Start" }).click();
    const input = overlay(page).getByRole("textbox");
    await expect(input).toBeFocused();
    await page.keyboard.type("x");
    await page.keyboard.press("Escape");
    const paused = overlay(page).getByRole("dialog", { name: "Paused" });
    await expect(paused).toBeVisible();
    await expect(paused.getByRole("button", { name: "Resume" })).toBeFocused();
    await page.keyboard.press("Escape");
    await expect(paused).toHaveCount(0);
    await overlay(page).getByRole("button", { name: "Close the arcade" }).click();
    await expect(overlay(page)).toHaveCount(0);
    await expect(page.locator('main [data-game-card="typing"]')).toBeFocused();
    await expect(page.locator("body")).not.toHaveAttribute("data-scroll-locked", /.*/);
  });

  test("Typing Race ships a clean line for a streak, and a refused key costs accuracy and the streak", async ({
    page,
  }) => {
    await openFromHub(page, "typing");
    await overlay(page).getByRole("button", { name: "Start" }).click();
    const prompt = overlay(page).locator(".sr-only", { hasText: "Type:" });
    const target = (await prompt.textContent())!.replace(/^Type:\s*/, "");
    await page.keyboard.type(target);
    const hud = overlay(page).locator("[data-hud]");
    await expect(hud).toContainText("Streak1");
    await expect(hud).toContainText("Accuracy100%");
    await expect(prompt).not.toHaveText(`Type: ${target}`);
    await page.keyboard.type("§");
    await expect(hud).toContainText("Streak0");
    await expect(hud).not.toContainText("Accuracy100%");
  });

  test("Packet Router: lay both cables on level 1, send with S, earn three stars and unlock level 2", async ({
    page,
  }) => {
    await openFromHub(page, "packet");
    await overlay(page).getByRole("button", { name: "Start" }).click();
    await expect(overlay(page).locator("[data-packet-tip]")).toBeVisible();
    for (const cable of await overlay(page).locator("[data-link]").all()) {
      await cable.focus();
      await page.keyboard.press("Enter");
      await expect(cable).toHaveAttribute("aria-pressed", "true");
    }
    await page.keyboard.press("s");
    await expect(overlay(page).locator("[data-packet-result]")).toContainText("3 of 3 stars");
    await expect(overlay(page).getByRole("button", { name: "Level 2" })).toBeEnabled();
    expect(await page.evaluate(() => JSON.parse(localStorage.getItem("arcade:v1") ?? "{}").packet)).toEqual([
      3,
    ]);
  });

  test("a finished round shows the score, GRID's line and a share action, and records the best locally", async ({
    page,
  }) => {
    await openFromHub(page, "runner");
    await page.evaluate(() => {
      const raf = window.requestAnimationFrame.bind(window);
      let skew = 0;
      const now = performance.now.bind(performance);
      performance.now = () => now() + skew;
      window.requestAnimationFrame = (cb) =>
        raf((t) => {
          skew += 400;
          cb(t + skew);
        });
    });
    await overlay(page).getByRole("button", { name: "Start" }).click();
    const final = overlay(page).locator("[data-final-score]");
    await expect(final).toBeVisible({ timeout: 15_000 });
    await expect(overlay(page).locator("[data-grid-comment]")).toContainText("GRID");
    await expect(overlay(page).getByRole("button", { name: "Play again" })).toBeFocused();
    await expect(overlay(page).getByRole("button", { name: "Share my score" })).toBeVisible();
    const best = await page.evaluate(
      () => JSON.parse(localStorage.getItem("arcade:v1") ?? "{}").games.runner.best,
    );
    expect(best).toBe(Number((await final.textContent())!.replace(/\D/g, "")));
    await settleAnimations(page);
    expect(await axe(page, "[data-arcade-overlay]")).toEqual([]);
  });

  test("the global board sends nothing until it is opened, and posts only after the visitor asks", async ({
    page,
  }) => {
    const calls: string[] = [];
    await page.route("**/api/arcade/scores**", (r) => {
      calls.push(r.request().method());
      return r.fulfill({ json: { enabled: false } });
    });
    await openFromHub(page, "snake");
    await overlay(page).getByRole("button", { name: "Start" }).click();
    await expect(overlay(page).locator("[data-final-score]")).toBeVisible({ timeout: 15_000 });
    expect(calls).toEqual([]);
    await overlay(page).getByRole("button", { name: "Global board" }).click();
    await expect.poll(() => calls).toEqual(["GET"]);
    await expect(overlay(page).getByText(/global board isn.t switched on here/i)).toBeVisible();
  });

  test("the terminal's play command opens a game, and play list names all five", async ({ page }) => {
    await mockStatus(page);
    await gotoReady(page, "/");
    await page.keyboard.press("~");
    const terminal = page.getByRole("dialog", { name: "Terminal" });
    await expect(terminal).toBeVisible();
    await page.keyboard.type("play list");
    await page.keyboard.press("Enter");
    for (const name of ["Typing Race", "Bug Squash", "Deploy Runner", "Branch Snake", "Packet Router"])
      await expect(terminal).toContainText(name);
    await page.keyboard.type("play squash");
    await page.keyboard.press("Enter");
    await expect(terminal).toHaveCount(0);
    await expect(overlay(page).locator('[data-game="squash"]')).toBeVisible();
  });

  test("GRID answers what games are on the site from the content, and /play launches one", async ({
    page,
  }) => {
    await mockStatus(page);
    await gotoHydrated(page, "/");
    const section = page.locator("#ask");
    await section.locator("[data-grid-inline]").scrollIntoViewIfNeeded();
    const box = section.getByRole("textbox", { name: "Ask GRID" });
    await box.fill("what games are on this site?");
    await box.press("Enter");
    const card = section.locator('[data-grid-card="game"]').last();
    await expect(card).toContainText("Packet Router");
    await expect(overlay(page)).toHaveCount(0);
    await box.fill("/play runner");
    await box.press("Enter");
    await expect(overlay(page).locator('[data-game="runner"]')).toBeVisible();
  });

  test("typing the word arcade anywhere opens the hub, and the Omnibar can start a game", async ({
    page,
  }) => {
    await mockStatus(page);
    await gotoReady(page, "/");
    await page.keyboard.type("arcade");
    await expect(overlay(page).locator("[data-game-card]")).toHaveCount(5);
    await page.keyboard.press("Escape");
    await expect(overlay(page)).toHaveCount(0);
    await page.keyboard.press("ControlOrMeta+k");
    await page.keyboard.type("Packet Router");
    await page.keyboard.press("Enter");
    await expect(overlay(page).locator('[data-game="packet"]')).toBeVisible();
  });

  test("a deep link opens the named game", async ({ page }) => {
    await mockStatus(page);
    await gotoReady(page, "/arcade?play=snake");
    await expect(overlay(page).locator('[data-game="snake"]')).toBeVisible();
    await expect(page).toHaveURL(/\/arcade$/);
  });

  test("the take-a-break prompt waits for a long, idle visit, is dismissable, and stays gone this session", async ({
    page,
  }) => {
    test.setTimeout(120_000);
    await page.clock.install();
    await mockStatus(page);
    await gotoReady(page, "/");
    const prompt = page.locator("[data-break-prompt]");
    await page.locator("#stack").evaluate((el) => el.scrollIntoView({ block: "center" }));
    await page.clock.runFor(60_000);
    await expect(prompt).toHaveCount(0);
    await page.locator("#work").evaluate((el) => el.scrollIntoView({ block: "center" }));
    await page.clock.runFor(120_000);
    await expect(prompt).toHaveCount(0);
    await page.locator("#stack").evaluate((el) => el.scrollIntoView({ block: "center" }));
    await page.clock.runFor(10_000);
    await expect(prompt).toBeVisible();
    await prompt.getByRole("button", { name: "Not now" }).click();
    await expect(prompt).toHaveCount(0);
    expect(await page.evaluate(() => sessionStorage.getItem("arcade:break"))).toBe("dismissed");
    await page.reload();
    await page.locator("#stack").evaluate((el) => el.scrollIntoView({ block: "center" }));
    await page.clock.runFor(170_000);
    await expect(prompt).toHaveCount(0);
  });

  test("with reduced motion the previews hold still", async ({ page }) => {
    await page.emulateMedia({ reducedMotion: "reduce" });
    await mockStatus(page);
    await gotoReady(page, "/arcade");
    const running = await page.evaluate(
      () =>
        document
          .getAnimations()
          .filter((a) => (a.effect as KeyframeEffect | null)?.target instanceof Element)
          .filter((a) => ((a.effect as KeyframeEffect).target as Element).closest("[data-preview]")).length,
    );
    expect(running).toBe(0);
  });
});

test.describe("Phase 6: the arcade on a phone @mobile", () => {
  test.use({ viewport: { width: 375, height: 812 }, hasTouch: true, isMobile: true });

  test("Branch Snake shows a direction pad and the header keeps to pause and sound while playing", async ({
    page,
  }) => {
    await openFromHub(page, "snake");
    await overlay(page).getByRole("button", { name: "Start" }).click();
    await expect(overlay(page).getByRole("group", { name: "Direction pad" })).toBeVisible();
    await expect(overlay(page).getByRole("button", { name: "Pause" })).toBeVisible();
    await expect(overlay(page).getByRole("button", { name: "Restart" })).toBeHidden();
    const pad = overlay(page).getByRole("button", { name: "Turn up" });
    const box = (await pad.boundingBox())!;
    expect(box.height).toBeGreaterThanOrEqual(44);
    await pad.tap();
  });

  test("the arcade hub fits a 375px screen without sideways scrolling", async ({ page }) => {
    await mockStatus(page);
    await gotoReady(page, "/arcade");
    const overflow = await page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth);
    expect(overflow).toBeLessThanOrEqual(0);
  });
});
