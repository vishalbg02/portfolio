import AxeBuilder from "@axe-core/playwright";
import { type Page } from "@playwright/test";
import { expect, test } from "./fixtures";
import { gotoHydrated, loadIslands } from "./helpers";

/** The Stack as a constellation on wide screens (with a list view a toggle away), an accordion on phones. */
const mockStatus = (page: Page) =>
  page.route("**/api/status", (r) => r.fulfill({ json: { checkedAt: "", statuses: {} } }));

async function openStack(page: Page) {
  await mockStatus(page);
  await gotoHydrated(page, "/");
  await loadIslands(page);
  const stack = page.locator("#stack");
  await stack.scrollIntoViewIfNeeded();
  await stack.locator("[data-cnode], h3 button").first().waitFor();
  return stack;
}

const opacity = (page: Page, sel: string) =>
  page.locator(sel).evaluate((e) => Number(getComputedStyle(e).opacity));

test.describe("Stack constellation, desktop", () => {
  test.use({ viewport: { width: 1280, height: 900 } });

  test("projects and internships are larger nodes among the skills, nothing overlaps, and a faint line joins every real use", async ({
    page,
  }) => {
    const stack = await openStack(page);
    const boxes = await stack.locator("[data-cnode]").evaluateAll((els) =>
      els.map((e) => {
        const r = e.getBoundingClientRect();
        return { x: r.left, y: r.top, w: r.width, h: r.height, node: e.hasAttribute("data-marker") };
      }),
    );
    expect(boxes.filter((b) => b.node).length).toBeGreaterThanOrEqual(6);
    const skillMax = Math.max(...boxes.filter((b) => !b.node).map((b) => b.h));
    expect(Math.min(...boxes.filter((b) => b.node).map((b) => b.h))).toBeGreaterThan(skillMax);
    for (let i = 0; i < boxes.length; i++)
      for (let j = i + 1; j < boxes.length; j++) {
        const a = boxes[i]!;
        const b = boxes[j]!;
        const apart =
          a.x + a.w <= b.x + 0.5 ||
          b.x + b.w <= a.x + 0.5 ||
          a.y + a.h <= b.y + 0.5 ||
          b.y + b.h <= a.y + 0.5;
        expect(apart, `nodes ${i} and ${j} overlap`).toBe(true);
      }
    await expect(
      stack.getByRole("button", { name: /Firebase.*used in Golden Verdict, Talnio, Social Agent/ }),
    ).toBeVisible();
    await expect(stack.locator("[data-marker='role-coveiot']")).toContainText("internship");
    const lines = stack.locator("[data-layer=base] line");
    expect(await lines.count()).toBeGreaterThanOrEqual(15);
    expect(await lines.first().getAttribute("stroke-width")).toBe("1");
  });

  test("pinning a skill lights its projects with accent lines, dims the rest, and shows the evidence", async ({
    page,
  }) => {
    const stack = await openStack(page);
    const firebase = stack.getByRole("button", { name: /^Firebase/ });
    await firebase.click();
    await expect(firebase).toHaveAttribute("aria-pressed", "true");
    await page.mouse.move(2, 2);
    await expect(stack.locator(".stack-wire")).toHaveCount(3);
    expect(await opacity(page, "#stack [data-cnode='golden-verdict']")).toBe(1);
    expect(await opacity(page, "#stack [data-cnode='lansymphony']")).toBeLessThan(0.6);
    const dash = await stack
      .locator(".stack-wire")
      .first()
      .evaluate((e) => getComputedStyle(e).strokeDasharray);
    expect(dash).not.toBe("none");
    const evidence = stack.locator("[data-evidence] li");
    expect(await evidence.count()).toBeGreaterThanOrEqual(1);
    await expect(evidence.first()).toContainText(/^(Golden Verdict|Talnio|Social Agent):/);
    await stack.getByRole("button", { name: "Ask GRID where" }).click();
    await expect(
      page.getByRole("dialog", { name: /GRID/ }).getByText("Where did he use Firebase?"),
    ).toBeVisible();
  });

  test("pinning a project lights every skill it used and dims the others; pressing it again unpins", async ({
    page,
  }) => {
    const stack = await openStack(page);
    const lan = stack.locator("[data-cnode='lansymphony']");
    await lan.click();
    await expect(lan).toHaveAttribute("aria-pressed", "true");
    await page.mouse.move(2, 2);
    const wires = await stack.locator(".stack-wire").count();
    expect(wires).toBeGreaterThanOrEqual(3);
    expect(await opacity(page, "#stack [data-cnode='golden-verdict']")).toBeLessThan(0.6);
    await lan.click();
    await expect(lan).toHaveAttribute("aria-pressed", "false");
  });

  test("the list view is a toggle away and holds the same skills by area", async ({ page }) => {
    const stack = await openStack(page);
    const views = stack.getByRole("group", { name: "Stack view" });
    await views.getByRole("button", { name: "List" }).click();
    await expect(stack.locator("[data-constellation]")).toHaveCount(0);
    await expect(stack.getByRole("heading", { level: 3 })).toHaveCount(7);
    await views.getByRole("button", { name: "Constellation" }).click();
    await expect(stack.locator("[data-constellation]")).toHaveCount(1);
  });

  test("under reduced motion the lit lines are plain, finished lines", async ({ page }) => {
    await page.emulateMedia({ reducedMotion: "reduce" });
    const stack = await openStack(page);
    await stack.getByRole("button", { name: /^Firebase/ }).click();
    await page.mouse.move(2, 2);
    await expect(stack.locator(".stack-wire")).toHaveCount(3);
    const style = await stack
      .locator(".stack-wire")
      .first()
      .evaluate((e) => {
        const cs = getComputedStyle(e);
        return { dash: cs.strokeDasharray, animation: cs.animationName };
      });
    expect(style).toEqual({ dash: "none", animation: "none" });
  });

  test("is axe-clean with a project pinned, and in the list view", async ({ page }) => {
    const stack = await openStack(page);
    await stack.locator("[data-cnode='lansymphony']").click();
    const scan = async () =>
      (
        await new AxeBuilder({ page })
          .include("#stack")
          .withTags(["wcag2a", "wcag2aa", "wcag21aa", "wcag22aa"])
          .analyze()
      ).violations.filter((v) => v.impact === "serious" || v.impact === "critical");
    expect(await scan()).toEqual([]);
    await stack.getByRole("group", { name: "Stack view" }).getByRole("button", { name: "List" }).click();
    expect(await scan()).toEqual([]);
  });
});

test.describe("Stack map, phone", () => {
  test.use({ viewport: { width: 390, height: 844 }, hasTouch: true });

  test("an accordion by area: one open at a time, skills as 44 px rows with a dot per project, details under the one you tap", async ({
    page,
  }) => {
    const stack = await openStack(page);
    await expect(stack.getByTestId("stack-lines")).toHaveCount(0);
    const areas = stack.getByRole("heading", { level: 3 }).getByRole("button");
    await expect(areas).toHaveCount(7);
    await expect(areas.first()).toHaveAttribute("aria-expanded", "true");
    await expect(areas.nth(1)).toHaveAttribute("aria-expanded", "false");
    await expect(stack.getByRole("button", { name: /^Spring Boot/ })).toBeVisible();
    await areas.nth(1).click();
    await expect(areas.first()).toHaveAttribute("aria-expanded", "false");
    await expect(areas.nth(1)).toHaveAttribute("aria-expanded", "true");
    const react = stack.getByRole("button", { name: /^React/ }).first();
    await expect(react).toBeVisible();
    expect((await react.boundingBox())!.height).toBeGreaterThanOrEqual(44);
    await react.click();
    await expect(stack.locator("[aria-live=polite]")).toContainText("used in");
    await expect(stack.getByRole("button", { name: "Ask GRID where" })).toBeVisible();
    const overflow = await page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth);
    expect(overflow).toBeLessThanOrEqual(0);
  });
});
