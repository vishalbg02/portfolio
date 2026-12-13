import { type Page } from "@playwright/test";
import { expect, test } from "./fixtures";
import { gotoHydrated } from "./helpers";

/** V3 · Phase 5: pixel-dissolve, square button fill, Contact (QR and vCard), Experience monograms. */
const mockStatus = (page: Page) =>
  page.route("**/api/status", (r) => r.fulfill({ json: { checkedAt: "", statuses: {} } }));

test.describe("pixel dissolve", () => {
  test("a new page dissolves in: squares cover the viewport, never take a click, and clear on their own", async ({
    page,
  }) => {
    await mockStatus(page);
    await gotoHydrated(page, "/");
    await page.waitForTimeout(1800); // the effect's code is fetched when the browser is idle
    const seen = page
      .waitForFunction(
        () => {
          const e = document.querySelector("[data-pixel-reveal]");
          return e && { hidden: e.getAttribute("aria-hidden"), events: getComputedStyle(e).pointerEvents };
        },
        null,
        { timeout: 5000, polling: "raf" },
      )
      .then((h) => h.jsonValue());
    await page.locator("header").getByRole("link", { name: "Log", exact: true }).first().click();
    const layer = await seen;
    expect(layer?.hidden).toBe("true");
    expect(layer?.events).toBe("none");
    await expect(page).toHaveURL(/\/log$/);
    await expect(page.locator("[data-pixel-reveal]")).toHaveCount(0, { timeout: 3000 });
  });

  test("under reduced motion navigation is instant: no squares at all", async ({ page }) => {
    await page.emulateMedia({ reducedMotion: "reduce" });
    await mockStatus(page);
    await gotoHydrated(page, "/");
    await page.waitForTimeout(1800);
    let appeared = false;
    await page.exposeFunction("__sawLayer", () => (appeared = true));
    await page.evaluate(() => {
      new MutationObserver(() => {
        if (document.querySelector("[data-pixel-reveal]"))
          (window as unknown as { __sawLayer: () => void }).__sawLayer();
      }).observe(document.body, { childList: true, subtree: true });
    });
    await page.locator("header").getByRole("link", { name: "Log", exact: true }).first().click();
    await expect(page).toHaveURL(/\/log$/);
    await page.waitForTimeout(600);
    expect(appeared).toBe(false);
  });

  test("a dialog dissolves in too (the terminal), and a hash link on the same page does not wipe", async ({
    page,
  }) => {
    await mockStatus(page);
    await gotoHydrated(page, "/");
    await page.waitForTimeout(1800);
    let inDialog = false;
    await page.exposeFunction("__layerInDialog", () => (inDialog = true));
    await page.evaluate(() => {
      new MutationObserver((records) => {
        for (const r of records)
          for (const n of r.addedNodes)
            if (
              n instanceof HTMLElement &&
              "pixelReveal" in n.dataset &&
              n.parentElement?.getAttribute("role") === "dialog"
            )
              (window as unknown as { __layerInDialog: () => void }).__layerInDialog();
      }).observe(document.documentElement, { childList: true, subtree: true });
    });
    await page.keyboard.press("~");
    await expect.poll(() => inDialog, { timeout: 8000 }).toBe(true);
    await page.keyboard.press("Escape");
    await page.waitForTimeout(500);
    let wiped = false;
    await page.exposeFunction("__wiped", () => (wiped = true));
    await page.evaluate(() => {
      new MutationObserver(() => {
        if (document.querySelector("body > [data-pixel-reveal]"))
          (window as unknown as { __wiped: () => void }).__wiped();
      }).observe(document.body, { childList: true });
    });
    await page.evaluate(() => (location.hash = "#contact"));
    await page.waitForTimeout(600);
    expect(wiped).toBe(false);
  });
});

test.describe("buttons", () => {
  test("hovering a button sweeps a flat fill across in five steps; reduced motion keeps plain hover colours", async ({
    page,
  }) => {
    await mockStatus(page);
    await gotoHydrated(page, "/");
    const view = page
      .locator("section[aria-labelledby='hero-title']")
      .getByRole("link", { name: "Ask GRID" });
    const before = await view.evaluate((e) => getComputedStyle(e, "::before").animationName);
    expect(before).toBe("none");
    await view.hover();
    await expect
      .poll(() => view.evaluate((e) => getComputedStyle(e, "::before").animationName))
      .toBe("btn-fill");
    expect(await view.evaluate((e) => getComputedStyle(e, "::before").animationTimingFunction)).toBe(
      "steps(5)",
    );
    await page.emulateMedia({ reducedMotion: "reduce" });
    await page.mouse.move(2, 2);
    await view.hover();
    expect(await view.evaluate((e) => getComputedStyle(e, "::before").animationName)).toBe("none");
  });
});

// the cursor's tests live in cursor.spec.ts (V5 replaced the context cursor with the signature cursor)

test.describe("contact card", () => {
  test("serves a static vCard with only what the profile says, inline so a phone offers Add contact", async ({
    request,
  }) => {
    const res = await request.get("/vishal-b-g.vcf");
    expect(res.status()).toBe(200);
    expect(res.headers()["content-type"]).toContain("text/vcard");
    expect(res.headers()["content-disposition"]).toContain("inline");
    const body = await res.text();
    expect(body.startsWith("BEGIN:VCARD\r\nVERSION:3.0\r\n")).toBe(true);
    expect(body).toContain("FN:Vishal B G");
    expect(body).toContain("TEL;TYPE=CELL:+919663972259");
    expect(body).toContain("EMAIL;TYPE=INTERNET:vishalbg02@gmail.com");
    expect(body.endsWith("END:VCARD\r\n")).toBe(true);
  });

  test("Contact has a Save contact link and, on a desktop, a QR code for it", async ({ page }) => {
    await page.setViewportSize({ width: 1280, height: 900 });
    await mockStatus(page);
    await gotoHydrated(page, "/");
    const contact = page.locator("#contact");
    const save = contact.getByRole("link", { name: /Save contact/ });
    await expect(save).toHaveAttribute("href", "/vishal-b-g.vcf");
    await expect(save).toHaveAttribute("download", "Vishal_B_G.vcf");
    const qr = contact.getByTestId("contact-qr");
    await expect(qr).toBeVisible();
    await expect(qr).toHaveAttribute("aria-label", /QR code/);
    const box = (await qr.boundingBox())!;
    expect(box.width).toBeGreaterThanOrEqual(100);
    expect(await qr.locator("path").getAttribute("fill")).toBe("#0d1117"); // dark modules on a light tile
    await page.setViewportSize({ width: 390, height: 844 });
    await expect(qr).toBeHidden(); // a phone has the link, not a code to scan
    await expect(save).toBeVisible();
  });
});

test.describe("experience", () => {
  test("each role has a code-drawn monogram square (no logos, no images)", async ({ page }) => {
    await mockStatus(page);
    await page.goto("/");
    const marks = page.locator("#experience [data-monogram]");
    await expect(marks).toHaveCount(3);
    expect(await marks.evaluateAll((els) => els.map((e) => e.getAttribute("data-monogram")))).toEqual([
      "GV",
      "SA",
      "KT",
    ]);
    expect(await page.locator("#experience img").count()).toBe(0);
  });
});
