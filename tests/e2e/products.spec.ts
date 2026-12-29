import AxeBuilder from "@axe-core/playwright";
import { type Page } from "@playwright/test";
import { expect, test } from "./fixtures";
import { gotoReady, settleAnimations } from "./helpers";

/**
 * V5 · Phase 4: live products. Golden Verdict's "Try it live" window, the Virtual Tour loading by itself in its scene
 * (and leaving with it), Talnio's install QR, and LanSymphony's protocol to play with.
 */
const SLUGS = [
  "app-weft",
  "golden-verdict",
  "global-fire-harmonization",
  "talnio",
  "lansymphony",
  "virtual-tour",
] as const;
const VT = "https://virtual-tour-opal.vercel.app";

const status = (page: Page, vt = true) =>
  page.route("**/api/status", (r) =>
    r.fulfill({
      json: {
        checkedAt: new Date().toISOString(),
        statuses: {
          "golden-verdict": {
            slug: "golden-verdict",
            state: "live",
            latencyMs: 210,
            embeddable: false,
            checkedAt: new Date().toISOString(),
          },
          "virtual-tour": {
            slug: "virtual-tour",
            state: "live",
            latencyMs: 80,
            embeddable: vt,
            checkedAt: new Date().toISOString(),
          },
        },
      },
    }),
  );

/** Records window.open instead of opening anything. */
const spyOpen = (page: Page) =>
  page.addInitScript(() => {
    const w = window as unknown as { __opens: unknown[][] };
    w.__opens = [];
    window.open = (...a: unknown[]) => {
      w.__opens.push(a);
      return null;
    };
  });
const opens = (page: Page) => page.evaluate(() => (window as unknown as { __opens: string[][] }).__opens);

/** Scrolls the pinned stage to the middle of a scene (desktop). */
async function toScene(page: Page, scene: number) {
  const y = await page.evaluate(
    ([s, count]) => {
      const pin = document.querySelector(".work-pin")!;
      const stick = document.querySelector(".work-stick")!;
      const top = pin.getBoundingClientRect().top + window.scrollY - 56;
      return top + ((s + 0.5) / count) * (pin.clientHeight - stick.clientHeight);
    },
    [scene, SLUGS.length] as const,
  );
  await page.evaluate((top) => window.scrollTo(0, top), y);
  await expect(page.locator(".scene[data-active]")).toHaveAttribute("data-project", SLUGS[scene]!, {
    timeout: 8000,
  });
}
const vtFrame = (page: Page) => page.locator('.scene[data-project="virtual-tour"] [data-live-slot] iframe');

test.describe("Golden Verdict: Try it live", () => {
  test.use({ viewport: { width: 1440, height: 900 } });

  test("opens the real site in a phone-sized window from the scene; Desktop makes it 1280 × 800", async ({
    page,
  }) => {
    await spyOpen(page);
    await status(page);
    await gotoReady(page, "/");
    await toScene(page, 1);
    const group = page.locator('.scene[data-project="golden-verdict"] [data-try-live-group]');
    const btn = group.getByRole("button", { name: /Try it live/ });
    await expect(btn).toBeVisible();
    await expect(btn).toHaveAccessibleDescription("Opens the real site in a window.");
    await btn.click();
    let o = await opens(page);
    expect(o).toHaveLength(1);
    expect(o[0]![0]).toBe("https://goldenverdict.com");
    expect(o[0]![1]).toBe("gv-live");
    expect(o[0]![2]).toMatch(/^popup,noopener,width=420,height=860,left=-?\d+,top=-?\d+$/);

    await group.getByRole("button", { name: "Desktop" }).click();
    await expect(group.getByRole("button", { name: "Desktop" })).toHaveAttribute("aria-pressed", "true");
    await expect(group.getByRole("button", { name: "Phone" })).toHaveAttribute("aria-pressed", "false");
    await btn.click();
    o = await opens(page);
    expect(o[1]![2]).toMatch(/width=1280,height=(800|\d+),/);
    // the captures and the plain link stay
    await expect(page.locator('.scene[data-project="golden-verdict"] [data-visit-live]')).toHaveCount(1);
  });

  test("the case study offers it next to the captures", async ({ page }) => {
    await spyOpen(page);
    await status(page);
    await gotoReady(page, "/work/golden-verdict");
    const live = page.locator('[data-live="golden-verdict"]');
    await expect(live).toHaveAttribute("data-live-site", "captures");
    await live.getByRole("button", { name: /Try it live/ }).click();
    expect((await opens(page))[0]!.slice(0, 2)).toEqual(["https://goldenverdict.com", "gv-live"]);
    await expect(live.getByRole("link", { name: /Visit live site/ })).toBeVisible();
    await settleAnimations(page);
    const axe = await new AxeBuilder({ page }).include('[data-live="golden-verdict"]').analyze();
    expect(axe.violations.filter((v) => v.impact === "serious" || v.impact === "critical")).toEqual([]);
  });
});

test.describe("Golden Verdict on a phone", () => {
  test.use({ viewport: { width: 390, height: 844 }, hasTouch: true, isMobile: true });

  test("Try it live is a plain new tab, with no size toggle", async ({ page }) => {
    await spyOpen(page);
    await status(page);
    await gotoReady(page, "/work/golden-verdict");
    const live = page.locator('[data-live="golden-verdict"]');
    await expect(live.getByRole("button", { name: "Desktop" })).toBeHidden();
    await expect(live.getByText("Opens the real site in a new tab.")).toBeVisible();
    await live.getByRole("button", { name: /Try it live/ }).tap();
    expect(await opens(page)).toEqual([["https://goldenverdict.com", "_blank", "noopener"]]);
  });
});

test.describe("Virtual Tour: live in its scene", () => {
  test.use({ viewport: { width: 1440, height: 900 } });

  test("loads when its scene is active, under a shield the wheel scrolls through, and is removed on leaving", async ({
    page,
  }) => {
    await status(page);
    await gotoReady(page, "/");
    await toScene(page, 4);
    await expect(vtFrame(page)).toHaveCount(0);

    await toScene(page, 5);
    const frame = vtFrame(page);
    await expect(frame).toHaveCount(1);
    await expect(frame).toHaveAttribute("src", VT);
    await expect(frame).toHaveAttribute(
      "sandbox",
      "allow-scripts allow-same-origin allow-pointer-lock allow-popups allow-popups-to-escape-sandbox",
    );
    await expect(page.locator(".work-stage")).toHaveAttribute("data-hold", "");
    const shield = page.locator('.scene[data-project="virtual-tour"] [data-live-shield]');
    await expect(shield).toBeVisible();
    await expect(shield).toHaveText("This is the live site — click to take control");

    // the wheel over the live site scrolls the page (the pinned stage never traps it)
    const box = (await shield.boundingBox())!;
    await page.mouse.move(box.x + box.width / 2, box.y + box.height / 2);
    const before = await page.evaluate(() => window.scrollY);
    await page.mouse.wheel(0, 120);
    await expect.poll(() => page.evaluate(() => window.scrollY)).toBeGreaterThan(before);
    await page.evaluate((y) => window.scrollTo(0, y), before);
    await expect(page.locator(".scene[data-active]")).toHaveAttribute("data-project", "virtual-tour");

    // a click hands the site over; leaving it with the pointer, or Esc, gives the page back
    await shield.click();
    await expect(shield).toBeHidden();
    await page.mouse.move(5, 300);
    await expect(shield).toBeVisible();
    await shield.click();
    await expect(shield).toBeHidden();
    await page.locator(".work-stage").focus();
    await page.keyboard.press("Escape");
    await expect(shield).toBeVisible();

    await settleAnimations(page);
    const axe = await new AxeBuilder({ page }).include('.scene[data-project="virtual-tour"]').analyze();
    expect(axe.violations.filter((v) => v.impact === "serious" || v.impact === "critical")).toEqual([]);

    // leaving the scene removes the frame and shows the captures again
    await toScene(page, 3);
    await expect(vtFrame(page)).toHaveCount(0);
    await expect(page.locator('.scene[data-project="virtual-tour"] [data-live-slot]').first()).toBeHidden();
  });

  test("is never loaded under Save-Data", async ({ page }) => {
    await page.addInitScript(() =>
      Object.defineProperty(navigator, "connection", { value: { saveData: true }, configurable: true }),
    );
    await status(page);
    await gotoReady(page, "/");
    await toScene(page, 5);
    await page.waitForTimeout(800);
    await expect(vtFrame(page)).toHaveCount(0);
  });
});

test.describe("Virtual Tour on a phone", () => {
  test.use({ viewport: { width: 390, height: 844 }, hasTouch: true, isMobile: true });

  test("is never loaded by itself", async ({ page }) => {
    await status(page);
    await gotoReady(page, "/");
    await page.locator('.scene[data-project="virtual-tour"]').scrollIntoViewIfNeeded();
    await page
      .locator('.scene[data-project="virtual-tour"]')
      .evaluate((el) => el.scrollIntoView({ inline: "center", block: "nearest" }));
    await page.waitForTimeout(1000);
    expect(await page.locator("iframe").count()).toBe(0);
  });
});

test.describe("Talnio: install from a desktop", () => {
  test("the QR shows from lg up, next to a plain Google Play button", async ({ page }) => {
    await page.setViewportSize({ width: 1440, height: 900 });
    await gotoReady(page, "/work/talnio");
    const qr = page.getByTestId("store-qr");
    await expect(qr).toBeVisible();
    await expect(qr).toHaveAccessibleName("QR code for Talnio on Google Play");
    await expect(page.getByText("Scan to install")).toBeVisible();
    await expect(page.getByRole("link", { name: /Open on Google Play/ })).toHaveAttribute(
      "href",
      /^https:\/\/play\.google\.com\/store\/apps\/details\?id=com\.talnio\.talnio/,
    );
    await page.setViewportSize({ width: 390, height: 844 });
    await expect(qr).toBeHidden();
    await expect(page.getByRole("link", { name: /Open on Google Play/ })).toBeVisible();
  });
});

test.describe("LanSymphony: the protocol, to play with", () => {
  test.use({ viewport: { width: 1440, height: 900 } });

  test("dragging a peer next to another connects them; the buttons do the same from the keyboard", async ({
    page,
  }) => {
    await status(page);
    await gotoReady(page, "/");
    await toScene(page, 4);
    const sim = page.locator(".scene[data-active] .beat[data-active] [data-lan-sim]");
    await expect(sim).toBeVisible({ timeout: 8000 });
    await expect(sim.getByRole("group", { name: "Interactive illustration of the protocol." })).toBeVisible();
    await expect(sim).toHaveAttribute("data-links", "");
    await expect(sim.locator('[data-lock="closed"]')).toHaveCount(0);

    // drag C up next to A
    const a = (await sim.locator('[data-peer="A"] circle').first().boundingBox())!;
    const c = (await sim.locator('[data-peer="C"] circle').first().boundingBox())!;
    await page.mouse.move(c.x + c.width / 2, c.y + c.height / 2);
    await page.mouse.down();
    await page.mouse.move(a.x + a.width / 2 + 40, a.y + a.height / 2 + 120, { steps: 8 });
    await page.mouse.up();
    await expect(sim).toHaveAttribute("data-links", "AC");
    await expect(sim.locator('[data-lock="closed"]')).toHaveCount(2);
    await expect(sim.locator("[data-pbkdf2]")).toHaveText(
      "same passphrase → same key (PBKDF2) · no key exchange",
    );
    await expect(sim.locator('[data-link="AC"]')).toContainText("gAAAAA…");
    await expect(sim.locator('[data-link="AC"]')).toContainText("TCP 9999");

    // the keyboard path
    await sim.getByRole("button", { name: "Reset" }).focus();
    await page.keyboard.press("Enter");
    await expect(sim).toHaveAttribute("data-links", "");
    await sim.getByRole("button", { name: "Connect A and B" }).focus();
    await page.keyboard.press("Enter");
    await expect(sim).toHaveAttribute("data-links", "AB");
    await expect(sim.getByRole("status")).toHaveText(
      /^A and B found each other by UDP broadcast on port 9998\./,
    );
    await sim.getByRole("button", { name: "Connect C and D" }).click();
    await expect(sim).toHaveAttribute("data-links", "AB CD");

    await settleAnimations(page);
    const axe = await new AxeBuilder({ page }).include("[data-lan-sim]").analyze();
    expect(axe.violations.filter((v) => v.impact === "serious" || v.impact === "critical")).toEqual([]);
  });

  test("a flung peer keeps gliding after release, and a click on empty space sends a packet", async ({
    page,
  }) => {
    await status(page);
    await gotoReady(page, "/");
    await toScene(page, 4);
    const sim = page.locator(".scene[data-active] .beat[data-active] [data-lan-sim]");
    await expect(sim).toBeVisible({ timeout: 8000 });

    const peer = sim.locator('[data-peer="C"] circle').first();
    const cx = () => peer.evaluate((el) => Number(el.getAttribute("cx")));
    const c = (await peer.boundingBox())!;
    await page.mouse.move(c.x + c.width / 2, c.y + c.height / 2);
    await peer.evaluate(
      (el, [x, y]) => {
        const at = (dx: number, dy: number, buttons: number) => ({
          bubbles: true,
          cancelable: true,
          composed: true,
          pointerId: 1,
          pointerType: "mouse",
          isPrimary: true,
          clientX: x + dx,
          clientY: y + dy,
          buttons,
        });
        const wait = (ms: number) => {
          const t = performance.now();
          while (performance.now() - t < ms);
        };
        el.dispatchEvent(new PointerEvent("pointerdown", at(0, 0, 1)));
        for (let i = 1; i <= 5; i++) {
          wait(12);
          el.dispatchEvent(new PointerEvent("pointermove", at(i * 25, -i * 5, 1)));
        }
        wait(8);
        el.dispatchEvent(new PointerEvent("pointerup", at(125, -25, 0)));
      },
      [c.x + c.width / 2, c.y + c.height / 2] as const,
    );
    const released = await cx();
    await expect.poll(cx, { timeout: 3000 }).toBeGreaterThan(released + 20);

    const bg = (await sim.locator("[data-lan-bg]").boundingBox())!;
    await page.mouse.click(bg.x + bg.width * 0.5, bg.y + bg.height * 0.45);
    const ping = sim.locator("[data-lan-ping] .lan-ping-body");
    await expect(ping).toHaveCount(1);
    await expect.poll(() => ping.evaluate((el) => getComputedStyle(el).opacity), { timeout: 3000 }).toBe("0");
  });

  test("with reduced motion it is in its final state: both pairs connected", async ({ page }) => {
    await status(page);
    await gotoReady(page, "/");
    await toScene(page, 4);
    const sim = page.locator("[data-lan-sim]");
    await expect(sim).toHaveAttribute("data-links", "");
    await page.emulateMedia({ reducedMotion: "reduce" });
    await expect(sim).toHaveAttribute("data-links", "AB CD");
    const running = await sim.evaluate(
      (el) => el.getAnimations({ subtree: true }).filter((a) => a.playState === "running").length,
    );
    expect(running).toBe(0);
  });
});
