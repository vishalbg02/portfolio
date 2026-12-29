import AxeBuilder from "@axe-core/playwright";
import { expect, test } from "./fixtures";
import { gotoReady, settleAnimations } from "./helpers";

const visibleItems = (page: import("@playwright/test").Page) =>
  page.evaluate(() =>
    [...document.querySelectorAll<HTMLElement>("[data-work-item]")]
      .filter((el) => !el.hidden)
      .sort((a, b) => Number(a.style.order || 0) - Number(b.style.order || 0))
      .map((el) => el.dataset.workItem),
  );

test.describe("Projects page: filters, sorting, also built", () => {
  test.use({ viewport: { width: 1440, height: 900 } });

  test("search, tier and technology narrow the list, the URL keeps it, and Clear resets", async ({
    page,
  }) => {
    await gotoReady(page, "/work");
    const filters = page.locator("[data-work-filters]");
    const status = filters.getByRole("status");
    await expect(status).toHaveText("10 projects");

    await filters.getByRole("searchbox", { name: "Search" }).fill("python");
    await expect(status).toHaveText("6 of 10 projects");
    await expect(page).toHaveURL(/\/work\?q=python$/);
    expect(await visibleItems(page)).toEqual([
      "app-weft",
      "global-fire-harmonization",
      "lansymphony",
      "suraksha-ai",
      "intelligent-multi-mode-ai-agent",
      "zeroconnect-workspace",
    ]);

    await filters.getByRole("button", { name: "Also built" }).click();
    await expect(filters.getByRole("button", { name: "Also built" })).toHaveAttribute("aria-pressed", "true");
    await expect(status).toHaveText("3 of 10 projects");
    await expect(page.locator('[data-work-section]:has([data-work-list="featured"])')).toBeHidden();

    await filters.getByRole("button", { name: "Clear" }).click();
    await expect(status).toHaveText("10 projects");
    await expect(page).toHaveURL(/\/work$/);

    await filters.getByRole("combobox", { name: "Technology" }).selectOption("React");
    expect(await visibleItems(page)).toEqual(["global-fire-harmonization", "virtual-tour"]);

    await filters.getByRole("searchbox", { name: "Search" }).fill("cobol");
    await expect(filters.getByText("Nothing matches.")).toBeVisible();
  });

  test("a shared link opens with its filters applied, sorted newest first", async ({ page }) => {
    await gotoReady(page, "/work?tier=also&sort=newest");
    await expect(page.locator("[data-work-filters]").getByRole("status")).toHaveText("4 of 10 projects");
    expect(await visibleItems(page)).toEqual([
      "zeroconnect-workspace",
      "ksp-crimemind-ai",
      "intelligent-multi-mode-ai-agent",
      "suraksha-ai",
    ]);
  });

  test("the home page names the also-built projects in one line that links to their cards", async ({
    page,
  }) => {
    await gotoReady(page, "/");
    const line = page.locator("[data-also-built-line]");
    await expect(line.getByRole("link")).toHaveText([
      "SurakshaAI",
      "Multi-Mode AI Agent",
      "KSP CrimeMind AI",
      "ZeroConnect Workspace",
      /^All 10 projects, with filters/,
    ]);
    await expect(line.getByRole("link").first()).toHaveAttribute("href", "/work#suraksha-ai");
    await expect(page.getByRole("link", { name: "All 10 projects, with filters" })).toHaveAttribute(
      "href",
      "/work",
    );
  });

  test("every also-built project has an anchor, its repository, and only filled metrics", async ({
    page,
  }) => {
    await gotoReady(page, "/work#suraksha-ai");
    const card = page.locator("#suraksha-ai");
    await expect(card).toBeInViewport();
    await expect(card.getByRole("link", { name: /Live/ })).toHaveAttribute(
      "href",
      "https://suraksha-ai-vishal.vercel.app/",
    );
    for (const slug of [
      "suraksha-ai",
      "intelligent-multi-mode-ai-agent",
      "ksp-crimemind-ai",
      "zeroconnect-workspace",
    ])
      await expect(page.locator(`#${slug}`).getByRole("link", { name: /Code/ })).toHaveAttribute(
        "href",
        /^https:\/\/github\.com\/vishalbg02\//,
      );
    const datathonMetric = page.locator("#ksp-crimemind-ai [data-metrics]");
    await expect(datathonMetric.locator("dt")).toHaveText("Datathon result");
    await expect(datathonMetric.locator("dd")).toHaveText("Took part");
  });

  test("the page has no serious axe violations, and works without the filters at 375", async ({ page }) => {
    await gotoReady(page, "/work");
    await settleAnimations(page);
    const axe = await new AxeBuilder({ page }).analyze();
    expect(axe.violations.filter((v) => v.impact === "serious" || v.impact === "critical")).toEqual([]);
    await page.setViewportSize({ width: 375, height: 812 });
    expect(await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth)).toBe(true);
  });
});

test.describe("Global Fire Harmonization case study", () => {
  test("shows the real screenshots, says where they come from, and only filled metrics", async ({ page }) => {
    await gotoReady(page, "/work/global-fire-harmonization");
    await expect(page.getByRole("heading", { level: 1 })).toHaveText("Global Fire Harmonization");
    await expect(page.locator("#gallery-h")).toHaveText(
      "Screenshots of the running app, from its repository",
    );
    const metrics = page.locator("[data-metrics]").first();
    await expect(metrics).toContainText("6,491,894 · 0 mismatches");
    await expect(page.getByText("Space Apps result")).toHaveCount(0);
    await expect(page.getByText("from the project")).toBeVisible();
    await expect(page.getByRole("link", { name: /pipeline\/harmonize\.py/ })).toHaveAttribute(
      "href",
      "https://github.com/vishalbg02/global-fire-harmonization/blob/main/pipeline/harmonize.py",
    );
  });
});

test.describe("Work cursor moments", () => {
  test.use({ viewport: { width: 1440, height: 900 } });

  test("a mockup tilts toward the pointer with a neutral edge, and settles back when it leaves", async ({
    page,
  }) => {
    await gotoReady(page, "/work/global-fire-harmonization");
    const hero = page.locator("header [data-cursor-tilt]").first();
    const box = (await hero.boundingBox())!;
    await page.mouse.move(box.x + box.width * 0.9, box.y + box.height * 0.2, { steps: 6 });
    await expect(hero).toHaveAttribute("data-tilting", "");
    await expect
      .poll(() => hero.evaluate((el) => Number(el.style.getPropertyValue("--tilt-nx"))))
      .toBeGreaterThan(0.3);
    const frame = hero.locator("> :first-child");
    await expect.poll(() => frame.evaluate((el) => getComputedStyle(el).transform)).not.toBe("none");
    const edge = await frame.evaluate((el) => getComputedStyle(el, "::after").boxShadow);
    expect(edge).toMatch(/inset/);
    expect(edge).not.toMatch(/\d+px \d+px [1-9]/);
    await page.mouse.move(5, 5, { steps: 4 });
    await expect(hero).not.toHaveAttribute("data-tilting", "", { timeout: 4000 });
  });

  test("never tilts under reduced motion", async ({ browser }) => {
    const ctx = await browser.newContext({ reducedMotion: "reduce", viewport: { width: 1440, height: 900 } });
    const page = await ctx.newPage();
    await gotoReady(page, "/work/global-fire-harmonization");
    const hero = page.locator("header [data-cursor-tilt]").first();
    const box = (await hero.boundingBox())!;
    await page.mouse.move(box.x + box.width * 0.9, box.y + box.height * 0.2, { steps: 6 });
    await page.waitForTimeout(300);
    expect(await hero.locator("> :first-child").evaluate((el) => getComputedStyle(el).transform)).toBe(
      "none",
    );
    await ctx.close();
  });
});
