import { type Page } from "@playwright/test";
import { SAMPLE_JD } from "@/components/match/sample-jd";
import { expect, test } from "./fixtures";
import { gotoReady, ownClient } from "./helpers";

const mockStatus = (page: Page) =>
  page.route("**/api/status", (r) => r.fulfill({ json: { checkedAt: "", statuses: {} } }));

const sheet = (page: Page) => page.getByRole("dialog", { name: "GRID, Vishal's AI" });

async function openSheet(page: Page) {
  await mockStatus(page);
  await gotoReady(page, "/");
  await page.getByRole("link", { name: "Ask GRID", exact: true }).first().click();
  await expect(sheet(page)).toBeVisible();
  return sheet(page);
}
async function ask(page: Page, text: string) {
  const box = sheet(page).getByRole("textbox", { name: "Ask GRID" });
  await box.fill(text);
  await box.press("Enter");
}

test.beforeEach(async ({ context }) => ownClient(context));
test.use({ viewport: { width: 1440, height: 900 } });

test.describe("GRID phase 4", () => {
  test("the trace follows the real stages, and an opinion question gets a pick with a runner-up", async ({
    page,
  }) => {
    const s = await openSheet(page);
    await ask(page, "What is his best work?");
    const trace = s.locator("[data-trace]").last();
    await expect(trace).toHaveAttribute("data-trace", "done");
    await expect(trace).toContainText("Matched a request, no model needed");
    await expect(trace).toContainText("Answered");
    await expect(s.getByText(/^His strongest work is /)).toBeVisible();
    await expect(s.getByText(/Runner-up: /)).toBeVisible();
  });

  test("inline citations match the chips, hovering shows the passage, clicking jumps", async ({ page }) => {
    const s = await openSheet(page);
    await ask(page, "What is his best work?");
    const cite = s.locator('[data-cite="1"]').last();
    await expect(cite).toBeVisible();
    await expect(cite).toHaveAttribute("data-cursor-label", "Jump to source");
    const chips = s.locator("[data-sources]").last().locator("[data-chip]");
    await expect(chips.first()).toHaveAttribute("data-chip", "1");
    const label = await cite.getAttribute("aria-label");
    const chipText = await chips.first().textContent();
    expect(chipText).toContain(label!.replace(/^Source 1: /, "").slice(0, 20));
    await cite.hover();
    const passage = s.locator("[data-passage]");
    await expect(passage).toBeVisible();
    await expect(passage).toHaveAttribute("data-passage", "1");
    await expect(chips.first()).toHaveClass(/border-accent/);
  });

  test("the slash menu lists commands, runs them with Enter, and /roast-my-resume stays light and factual", async ({
    page,
  }) => {
    const s = await openSheet(page);
    const box = s
      .getByRole("combobox", { name: "Ask GRID" })
      .or(s.getByRole("textbox", { name: "Ask GRID" }));
    await box.fill("/ro");
    const menu = s.getByRole("listbox", { name: "Commands" });
    await expect(menu.getByRole("option")).toHaveCount(1);
    await box.press("Enter");
    await expect(s.getByText(/^Roast, as ordered\./)).toBeVisible();
    await expect(s.locator('[data-grid-card="confirm"]')).toHaveCount(0);
  });

  test("a question it can't answer offers to message Vishal, and nothing is sent without Send", async ({
    page,
  }) => {
    let sent = 0;
    await page.route("**/api/grid/message", (r) => {
      sent++;
      return r.fulfill({ json: { ok: true } });
    });
    const s = await openSheet(page);
    await ask(page, "What is his favourite pizza topping?");
    const unknown = s.locator('[data-grid-card="unknown"]');
    await expect(unknown).toContainText("I don't know that one. Want to ask Vishal?");
    await unknown.getByRole("button", { name: "Ask Vishal this" }).click();
    await expect(s.locator('[data-grid-card="confirm"]').last()).toBeVisible();
    expect(sent).toBe(0);
  });

  test("the recruiter kit: summary, availability, fit report and tailored résumé", async ({ page }) => {
    const s = await openSheet(page);
    await s.getByRole("button", { name: "Recruiter", exact: true }).click();
    const kit = s.locator('[data-mode-kit="recruiter"]');
    await expect(kit.getByRole("button")).toHaveCount(4);
    await kit.getByRole("button", { name: /Tailored résumé/ }).click();
    const resume = s.locator('[data-grid-card="resume"]');
    await expect(resume.getByRole("button", { name: "Download PDF" })).toBeVisible();
    await expect(resume.locator("[data-resume-diff]")).toBeVisible();
  });

  test("the fit report: two columns, labelled states, and a PDF graded on the server", async ({ page }) => {
    const s = await openSheet(page);
    await ask(page, SAMPLE_JD);
    const rows = s.locator("[data-fit]");
    await expect(rows.first()).toBeVisible({ timeout: 15_000 });
    await expect(s.locator('[data-fit="strong"]').first()).toContainText("Matched");
    await expect(s.locator('[data-fit="gap"]').first()).toContainText("Missing");
    const cols = await rows
      .first()
      .evaluate((el) => getComputedStyle(el).gridTemplateColumns.split(" ").length);
    expect(cols).toBe(2);
    const download = page.waitForEvent("download");
    await s.locator('[data-grid-card="match"]').getByRole("button", { name: "Download PDF" }).click();
    expect((await download).suggestedFilename()).toBe("Vishal_BG_Fit_Report.pdf");
  });

  test("page actions: GRID's labelled pointer glides to where it took you", async ({ page }) => {
    await openSheet(page);
    await ask(page, "take me to experience");
    const pointer = page.locator(".grid-pointer");
    await expect(pointer).toHaveAttribute("data-state", "arrived", { timeout: 8_000 });
    await expect(pointer).toContainText("GRID");
    const heading = await page.evaluate(() => {
      const el = document.getElementById("experience")!;
      const r = (el.querySelector("h2, h3") ?? el).getBoundingClientRect();
      return { x: r.left, y: r.top };
    });
    const at = await pointer.evaluate((el) => {
      const m = /translate3d\(([-\d.]+)px, ([-\d.]+)px/.exec((el as HTMLElement).style.transform)!;
      return { x: Number(m[1]), y: Number(m[2]) };
    });
    expect(Math.abs(at.x - heading.x)).toBeLessThan(60);
    expect(Math.abs(at.y - heading.y)).toBeLessThan(40);
  });

  test("question sharing is off by default and sends nothing until it is turned on", async ({ page }) => {
    const shared: string[] = [];
    await page.route("**/api/grid/insight", (r) => {
      shared.push(r.request().postData() ?? "");
      return r.fulfill({ json: { ok: true, stored: false } });
    });
    const s = await openSheet(page);
    const toggle = s.getByRole("switch", { name: /Share my questions anonymously/ });
    await expect(toggle).toHaveAttribute("aria-checked", "false");
    await ask(page, "What is his best work?");
    await expect(s.getByText(/^His strongest work is /)).toBeVisible();
    await page.waitForTimeout(500);
    expect(shared).toEqual([]);
    await toggle.click();
    await expect(toggle).toHaveAttribute("aria-checked", "true");
    await ask(page, "Where did he use Spring Boot?");
    await expect.poll(() => shared.length).toBe(1);
    const body = JSON.parse(shared[0]!);
    expect(Object.keys(body).sort()).toEqual(["answered", "projects", "q"]);
    await expect(s.getByRole("link", { name: "What is kept" })).toHaveAttribute(
      "href",
      "/privacy#grid-insights",
    );
  });

  test("voice replies are off by default with a labelled toggle", async ({ page }) => {
    const s = await openSheet(page);
    const toggle = s.getByRole("button", { name: "Speak replies aloud" });
    if ((await toggle.count()) === 0) test.skip(true, "this browser has no speech synthesis");
    await expect(toggle).toHaveAttribute("aria-pressed", "false");
    await expect(toggle).toContainText("Voice off");
  });

  test("the palette runs a walkthrough and the overlay is blurred", async ({ page }) => {
    await mockStatus(page);
    await gotoReady(page, "/");
    await page.keyboard.press("Control+k");
    const input = page.getByRole("combobox").first();
    await input.fill("walkthrough lansymphony");
    await expect(page.getByRole("option", { name: /Play the LanSymphony walkthrough/ })).toBeVisible();
    const blur = await page.locator(".omni-overlay").evaluate((el) => getComputedStyle(el).backdropFilter);
    expect(blur).toContain("blur");
    await page.keyboard.press("Enter");
    await expect(page.locator('[data-scene][data-project="lansymphony"]')).toHaveAttribute(
      "data-active",
      "",
      {
        timeout: 8_000,
      },
    );
  });
});

test.describe("GRID phase 4 on a phone", () => {
  test.use({ viewport: { width: 375, height: 812 }, isMobile: true, hasTouch: true });

  test("the full-screen sheet fits its footer, sharing switch included, on screen", async ({ page }) => {
    await mockStatus(page);
    await gotoReady(page, "/");
    await page
      .getByRole("navigation", { name: "Quick links" })
      .getByRole("button", { name: "Ask GRID" })
      .click();
    const s = sheet(page);
    const toggle = s.getByRole("switch", { name: /Share my questions anonymously/ });
    await expect(toggle).toBeVisible();
    const fits = await toggle.evaluate((el) => {
      const form = el.closest("form")!.getBoundingClientRect();
      return (
        form.bottom <= window.innerHeight + 0.5 && el.getBoundingClientRect().bottom <= window.innerHeight
      );
    });
    expect(fits).toBe(true);
  });
});
