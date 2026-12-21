import AxeBuilder from "@axe-core/playwright";
import { type Page } from "@playwright/test";
import { expect, test } from "./fixtures";
import { gotoHydrated, gotoReady } from "./helpers";

const DAY = 86_400_000;

const mockStatus = (page: Page) =>
  page.route("**/api/status", (r) =>
    r.fulfill({ json: { checkedAt: new Date().toISOString(), statuses: {} } }),
  );

function mockSlots(page: Page, slots: string[]) {
  return page.route("**/api/slots", (r) =>
    r.fulfill({ json: { slots, source: slots.length ? "cal" : "unavailable" } }),
  );
}

const futureSlots = () => {
  const base = new Date(Date.now() + 2 * DAY);
  base.setUTCHours(4, 30, 0, 0);
  return [0, 30, 60].map((m) => new Date(base.getTime() + m * 60_000).toISOString());
};

const panel = (page: Page) => page.getByRole("dialog", { name: "Let's talk" });

const serious = async (page: Page) =>
  (
    await new AxeBuilder({ page }).withTags(["wcag2a", "wcag2aa", "wcag21aa", "wcag22aa"]).analyze()
  ).violations.filter((v) => v.impact === "serious" || v.impact === "critical");

test.describe("contact panel @1440", () => {
  test.use({ viewport: { width: 1440, height: 900 }, permissions: ["clipboard-read", "clipboard-write"] });

  test("Let's talk in the nav opens the panel without leaving the page, and Escape returns focus", async ({
    page,
  }) => {
    await mockStatus(page);
    await mockSlots(page, futureSlots());
    await gotoReady(page, "/work");
    const trigger = page
      .getByRole("navigation", { name: "Primary" })
      .getByRole("link", { name: "Let's talk" });
    await expect(trigger).toHaveAttribute("href", "/contact");
    await trigger.click();
    await expect(panel(page)).toBeVisible();
    await expect(page).toHaveURL(/\/work$/);
    await expect(panel(page).getByTestId("reach-line")).toContainText(/Available|Away/);
    await expect(panel(page).getByTestId("reach-line")).toContainText("Bengaluru");
    const direct = panel(page).getByRole("region", { name: "Or reach him directly" });
    for (const name of [/^Email/, /^WhatsApp/, /^LinkedIn/, /^GitHub/, /^Résumé/, /^Save contact/])
      await expect(direct.getByRole("link", { name })).toBeVisible();
    await expect(direct.getByRole("link", { name: /^WhatsApp/ })).toHaveAttribute(
      "href",
      /^https:\/\/wa\.me\/\d+\?text=/,
    );
    await expect(direct.getByRole("link", { name: /^Save contact/ })).toHaveAttribute(
      "href",
      "/vishal-b-g.vcf",
    );
    await expect(panel(page).getByTestId("contact-panel-qr")).toBeVisible();
    expect(await serious(page)).toEqual([]);
    await page.keyboard.press("Escape");
    await expect(panel(page)).toBeHidden();
    await expect(trigger).toBeFocused();
  });

  test("the booking tab shows free times in the visitor's zone and links each one to Cal.com", async ({
    page,
  }) => {
    await mockStatus(page);
    await mockSlots(page, futureSlots());
    await gotoReady(page, "/");
    await page.getByRole("navigation", { name: "Primary" }).getByRole("link", { name: "Let's talk" }).click();
    const tabs = panel(page).getByRole("tablist", { name: "Ways to talk" });
    await tabs.getByRole("tab", { name: /Book a 15-min call/ }).click();
    const slots = panel(page).getByTestId("book-slots");
    await expect(slots).toHaveAttribute("data-state", "ready");
    await expect(slots).toContainText("shown in");
    const first = slots.getByRole("link", { name: /^Book .* on Cal\.com/ }).first();
    await expect(first).toHaveAttribute(
      "href",
      /^https:\/\/cal\.com\/vishal-b-g-02\/15min\?date=\d{4}-\d{2}-\d{2}&month=\d{4}-\d{2}&slot=/,
    );
    await expect(first).toHaveAttribute("target", "_blank");
  });

  test("with no slots the booking tab falls back to the plain link", async ({ page }) => {
    await mockStatus(page);
    await mockSlots(page, []);
    await gotoReady(page, "/");
    await page.getByRole("navigation", { name: "Primary" }).getByRole("link", { name: "Let's talk" }).click();
    await panel(page)
      .getByRole("tab", { name: /Book a 15-min call/ })
      .click();
    await expect(panel(page).getByTestId("book-slots")).toHaveAttribute("data-state", "none");
    await expect(panel(page).getByTestId("book-fallback")).toBeVisible();
    await expect(
      panel(page)
        .getByRole("link", { name: /Cal\.com/ })
        .first(),
    ).toHaveAttribute("href", "https://cal.com/vishal-b-g-02/15min");
  });

  test("the topic changes the placeholder and the fields, and the message carries topic and page", async ({
    page,
  }) => {
    await mockStatus(page);
    let sent: Record<string, string> | null = null;
    await page.route("**/api/contact", async (route) => {
      sent = route.request().postDataJSON();
      await route.fulfill({ json: { ok: true, delivered: ["inbox", "phone"] } });
    });
    await gotoReady(page, "/work/talnio");
    await page.getByTestId("contact-nudge").getByRole("link", { name: "Let's talk" }).click();
    const form = panel(page).getByRole("form", { name: "Contact form" });
    const topics = panel(page).getByTestId("contact-topics");
    await expect(topics.getByRole("button", { name: "Hiring" })).toHaveAttribute("aria-pressed", "true");
    await expect(form.getByLabel("Role / company")).toBeVisible();
    await topics.getByRole("button", { name: "Just saying hi" }).click();
    await expect(form.getByLabel("Role / company")).toHaveCount(0);
    await expect(form.getByLabel("Message")).toHaveAttribute("placeholder", /Say hello/);
    await form.getByLabel("Name").fill("Asha Rao");
    await form.getByLabel("Email or phone").fill("+91 98765 43210");
    await form.getByLabel("Message").fill("Loved the Talnio write-up, just saying hello.");
    await form.getByRole("button", { name: /git push/ }).click();
    const log = panel(page).locator("[data-push]");
    await expect(log).toHaveAttribute("data-push", "done");
    await expect(log).toContainText("message -> inbox");
    await expect(log).toContainText("message -> phone");
    expect(sent).toMatchObject({
      name: "Asha Rao",
      email: "+91 98765 43210",
      topic: "hi",
      page: "/work/talnio",
    });
  });

  test("an invalid reach shows the new inline message and nothing is sent", async ({ page }) => {
    await mockStatus(page);
    let calls = 0;
    await page.route("**/api/contact", (route) => {
      calls++;
      return route.fulfill({ json: { ok: true } });
    });
    await gotoReady(page, "/contact");
    const form = page.getByRole("form", { name: "Contact form" });
    await form.getByLabel("Name").fill("Asha Rao");
    await form.getByLabel("Email or phone").fill("12345");
    await form.getByLabel("Message").fill("Hello there, Vishal, nice site.");
    await form.getByRole("button", { name: /git push/ }).click();
    await expect(form.getByText("Please enter an email address or a phone number.")).toBeVisible();
    expect(calls).toBe(0);
  });

  test("share copies a clean link to the page", async ({ page }) => {
    await mockStatus(page);
    await gotoHydrated(page, "/work/talnio?utm_source=x#top");
    await page.getByTestId("contact-nudge").getByTestId("share-link").click();
    await expect(page.getByText("Link copied")).toBeVisible();
    const copied = await page.evaluate(() => navigator.clipboard.readText());
    expect(copied).toMatch(/^https?:\/\/[^/]+\/work\/talnio$/);
  });

  test("GRID answers when he replies and shows the booking options", async ({ page }) => {
    await mockStatus(page);
    await mockSlots(page, futureSlots());
    await gotoReady(page, "/");
    await page.getByRole("link", { name: "Ask GRID", exact: true }).first().click();
    const sheet = page.getByRole("dialog", { name: "GRID, Vishal's AI" });
    const box = sheet.getByRole("textbox", { name: "Ask GRID" });
    await box.fill("how long does he take to reply?");
    await box.press("Enter");
    await expect(sheet.getByText(/in Bengaluru right now/)).toBeVisible();
    const card = sheet.locator('[data-grid-card="book"]');
    await expect(card.getByTestId("reach-line")).toBeVisible();
    await expect(card.getByTestId("book-slots")).toHaveAttribute("data-state", "ready");
  });
});

test.describe("contact page and small files", () => {
  test("/contact has the hub, contact structured data and social cards", async ({ page }) => {
    await mockStatus(page);
    await gotoReady(page, "/contact");
    await expect(page.getByRole("heading", { level: 1 })).toBeVisible();
    await expect(page.getByRole("tablist", { name: "Ways to talk" })).toBeVisible();
    const ld = await page.locator('script[type="application/ld+json"]').allTextContents();
    const types = ld.flatMap((t) =>
      (JSON.parse(t)["@graph"] ?? []).map((n: { "@type": string }) => n["@type"]),
    );
    expect(types).toEqual(expect.arrayContaining(["Person", "ContactPage", "BreadcrumbList"]));
    await expect(page.locator('meta[property="og:image"]')).toHaveAttribute("content", /opengraph-image/);
    await expect(page.locator('meta[name="twitter:card"]')).toHaveAttribute("content", "summary_large_image");
    expect(await serious(page)).toEqual([]);
  });

  test("every new page has its own share image and a large Twitter card", async ({ page }) => {
    for (const path of ["/daily", "/labs", "/mission", "/changelog", "/wall", "/arcade", "/privacy"]) {
      await page.goto(path);
      await expect(page.locator('meta[property="og:image"]'), path).toHaveAttribute(
        "content",
        /opengraph-image/,
      );
      await expect(page.locator('meta[name="twitter:card"]'), path).toHaveAttribute(
        "content",
        "summary_large_image",
      );
    }
  });

  test("QR, humans.txt and security.txt are served", async ({ request }) => {
    const qr = await request.get("/contact/qr.svg");
    expect(qr.headers()["content-type"]).toContain("image/svg+xml");
    expect(await qr.text()).toContain("<svg");
    const humans = await request.get("/humans.txt");
    expect(await humans.text()).toContain("Developer: Vishal B G");
    const security = await request.get("/.well-known/security.txt");
    const body = await security.text();
    expect(body).toMatch(/^Contact: mailto:/m);
    const expires = Date.parse(body.match(/^Expires: (.+)$/m)![1]!);
    expect(expires).toBeGreaterThan(Date.now());
  });

  test("the 404 page offers a way to reach him", async ({ page }) => {
    await mockStatus(page);
    await gotoReady(page, "/no-such-page");
    const nudge = page.getByTestId("contact-nudge");
    await expect(nudge).toContainText("Tell me and I'll fix it");
    await expect(nudge.getByRole("link", { name: /@/ })).toHaveAttribute("href", /^mailto:/);
    await nudge.getByRole("link", { name: "Let's talk" }).click();
    await expect(panel(page)).toBeVisible();
  });

  test("the privacy page says what the form collects and why", async ({ page }) => {
    await page.goto("/privacy#contact");
    const section = page.locator("#contact");
    await expect(section).toContainText("email address or phone number");
    await expect(section).toContainText("path of the page");
    await expect(section).toContainText("never for a newsletter");
    await expect(section).toContainText("Cal.com");
  });
});

test.describe("phone", () => {
  test.use({ viewport: { width: 375, height: 812 }, hasTouch: true });

  test("the dock opens the panel as a bottom sheet with no sideways scroll", async ({ page }) => {
    await mockStatus(page);
    await mockSlots(page, futureSlots());
    await gotoReady(page, "/");
    await page
      .getByRole("navigation", { name: "Quick links" })
      .getByRole("link", { name: "Contact" })
      .click();
    await expect(panel(page)).toBeVisible();
    const box = (await panel(page).boundingBox())!;
    expect(box.x).toBeLessThanOrEqual(1);
    expect(box.y + box.height).toBeGreaterThanOrEqual(811);
    await expect(panel(page).getByTestId("contact-panel-qr")).toBeHidden();
    const overflow = await panel(page).evaluate((el) => el.scrollWidth - el.clientWidth);
    expect(overflow).toBeLessThanOrEqual(0);
    await panel(page)
      .getByRole("tab", { name: /Book a 15-min call/ })
      .click();
    await expect(panel(page).getByTestId("book-slots")).toHaveAttribute("data-state", "ready");
    const chips = panel(page).getByRole("link", { name: /^Book .* on Cal\.com/ });
    for (const chip of await chips.all())
      expect((await chip.boundingBox())!.height).toBeGreaterThanOrEqual(44);
  });

  test("/contact fits a phone", async ({ page }) => {
    await mockStatus(page);
    await gotoReady(page, "/contact");
    const overflow = await page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth);
    expect(overflow).toBeLessThanOrEqual(0);
    expect(await serious(page)).toEqual([]);
  });
});
