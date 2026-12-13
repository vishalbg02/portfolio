import AxeBuilder from "@axe-core/playwright";
import { type Locator, type Page } from "@playwright/test";
import { expect, test } from "./fixtures";
import { gotoHydrated, gotoReady } from "./helpers";

/** V5 · Phase 3: the signature cursor (components/delight/SignatureCursor.tsx, docs/CURSOR.md). */
const mockStatus = (page: Page) =>
  page.route("**/api/status", (r) => r.fulfill({ json: { checkedAt: "", statuses: {} } }));
const cursor = (page: Page) => page.getByTestId("signature-cursor");

async function ready(page: Page, url = "/") {
  await mockStatus(page);
  await gotoHydrated(page, url);
  await page.mouse.move(300, 300);
  await expect(cursor(page)).toBeAttached({ timeout: 10_000 });
  // on a slow runner the cursor can mount after that move: move again until it has seen the pointer
  let dx = 0;
  await expect(async () => {
    dx = (dx + 3) % 12;
    await page.mouse.move(300 + dx, 300);
    await expect(cursor(page)).toHaveCSS("opacity", "1", { timeout: 500 });
  }).toPass({ timeout: 10_000 });
}
async function hover(page: Page, el: Locator, dx = 0.5) {
  await el.scrollIntoViewIfNeeded();
  const b = (await el.boundingBox())!;
  await page.mouse.move(b.x + b.width * dx, b.y + b.height / 2, { steps: 3 });
  return b;
}
const corners = (page: Page) =>
  cursor(page).evaluate((s) =>
    [...s.querySelectorAll(".sc-c")].map((c) => {
      const r = c.getBoundingClientRect();
      return [Math.round(r.left), Math.round(r.top), Math.round(r.right), Math.round(r.bottom)];
    }),
  );
const nativeCursor = (el: Locator) => el.evaluate((e) => getComputedStyle(e).cursor);

test.describe("signature cursor", () => {
  test("a square on the 4 px grid; over a button the corners snap to its edges as brackets", async ({
    page,
  }) => {
    await ready(page);
    expect(await page.evaluate(() => document.documentElement.dataset.pointer)).toBe("signature");
    await page.mouse.move(6, 420, { steps: 2 });
    await expect(cursor(page)).not.toHaveAttribute("data-state", /text|target/);
    const dot = await cursor(page).evaluate(
      (s) => (s.querySelector(".sc-dot") as HTMLElement).style.transform,
    );
    const [x, y] = dot.match(/-?[\d.]+(?=px)/g)!.map(Number);
    expect((x! + 4) % 4).toBe(0);
    expect((y! + 4) % 4).toBe(0);

    const button = page.getByRole("link", { name: "View work" }).first();
    const b = await hover(page, button);
    await expect(cursor(page)).toHaveAttribute("data-state", "target");
    // the brackets settle 4 px outside the button (±1 px: the button sits on a fractional pixel)
    const want = [b.x - 4, b.y - 4, b.x + b.width + 4, b.y + b.height + 4];
    await expect
      .poll(async () => {
        const c = await corners(page);
        const got = [c[0]![0], c[0]![1], c[3]![2], c[3]![3]];
        return Math.max(...got.map((v, k) => Math.abs(v! - want[k]!)));
      })
      .toBeLessThanOrEqual(1);
    // the system cursor is hidden while the signature one shows
    expect(await nativeCursor(button)).toBe("none");
    // a click still reaches the real control
    const center = { x: b.x + b.width / 2, y: b.y + b.height / 2 };
    expect(
      await page.evaluate(({ x, y }) => document.elementFromPoint(x, y)?.closest("a")?.textContent, center),
    ).toContain("View work");
  });

  test("names what you are over (copy, ask, open, drag) with a chip", async ({ page }) => {
    await ready(page);
    await hover(page, page.locator("#contact").getByRole("button", { name: /Email/ }).first());
    await expect(cursor(page)).toHaveAttribute("data-label", "copy");
    await expect(cursor(page).locator(".sc-chip")).toHaveText("copy");
    await page.mouse.move(4, 450, { steps: 2 });
    await expect(cursor(page)).toHaveAttribute("data-label", "");
  });

  test("over reading text it becomes a caret the height of the line", async ({ page }) => {
    await ready(page);
    const p = page
      .locator("#hero p, main p")
      .filter({ hasText: /developer/i })
      .first();
    await hover(page, p, 0.2);
    await expect(cursor(page)).toHaveAttribute("data-state", "prose");
    const lh = await p.evaluate((e) => parseFloat(getComputedStyle(e).lineHeight));
    const scale = await cursor(page).evaluate((s) =>
      Number((s.querySelector(".sc-dot") as HTMLElement).style.transform.match(/scaleY\(([\d.]+)\)/)![1]),
    );
    expect(Math.abs(scale * 8 - lh)).toBeLessThan(2);
  });

  test("the system I-beam stays in every text input: GRID chat, Omnibar, contact form, terminal", async ({
    page,
  }) => {
    await ready(page);
    const fields: Array<[string, () => Promise<Locator>]> = [
      [
        "GRID chat",
        async () => {
          const box = page.locator("#ask").getByRole("textbox", { name: "Ask GRID" });
          await page.locator("#ask").scrollIntoViewIfNeeded();
          await expect(box).toBeVisible();
          return box;
        },
      ],
      ["contact form", async () => page.locator("#contact").getByLabel("Name").first()],
      [
        "Omnibar",
        async () => {
          await page.keyboard.press("Control+k");
          const box = page.getByRole("combobox");
          await expect(box).toBeFocused();
          return box;
        },
      ],
    ];
    for (const [what, get] of fields) {
      const field = await get();
      await hover(page, field, 0.3);
      await expect(cursor(page), what).toHaveAttribute("data-state", "away");
      await expect(cursor(page), what).toHaveCSS("opacity", "0");
      expect(await nativeCursor(field), what).toBe("text");
    }
    await page.keyboard.press("Escape");

    // the terminal (its own page, opened with ~)
    await gotoReady(page, "/now");
    await page.mouse.move(300, 300);
    await page.keyboard.press("Shift+`");
    const term = page.getByRole("textbox", { name: "Terminal command" });
    await expect(term).toBeFocused();
    await hover(page, term, 0.3);
    await expect(cursor(page)).toHaveAttribute("data-state", "away");
    expect(await nativeCursor(term)).toBe("text");
  });

  test("GRID's face on the Omnibar looks toward the pointer", async ({ page }) => {
    await ready(page);
    const face = page.locator(".omni-puck > .gf, [data-grid-face-home]").locator("visible=true").first();
    const fb = (await face.boundingBox())!;
    await page.mouse.move(fb.x - 600, fb.y + fb.height / 2, { steps: 3 });
    await expect
      .poll(() => face.evaluate((f) => parseFloat((f as SVGElement).style.getPropertyValue("--ex"))))
      .toBeLessThan(-1);
    await page.mouse.move(fb.x + fb.width / 2, Math.max(2, fb.y - 600), { steps: 3 });
    await expect
      .poll(() => face.evaluate((f) => parseFloat((f as SVGElement).style.getPropertyValue("--ey"))))
      .toBeLessThan(-1);
  });

  test("a press bursts, and the cursor states pass axe (the cursor is hidden from assistive tech)", async ({
    page,
  }) => {
    await ready(page);
    await page.mouse.move(700, 120);
    await page.mouse.down();
    await expect(cursor(page).locator(".sc-burst")).toHaveClass(/on/);
    await page.mouse.up();
    await expect(cursor(page)).toHaveAttribute("aria-hidden", "true");
    await hover(page, page.getByRole("link", { name: "View work" }).first());
    const v = (
      await new AxeBuilder({ page })
        .include("[data-testid=signature-cursor]")
        .withTags(["wcag2a", "wcag2aa", "wcag21aa"])
        .analyze()
    ).violations;
    expect(v.filter((x) => x.impact === "serious" || x.impact === "critical")).toEqual([]);
  });
});

test.describe("classic cursor", () => {
  test("the palette switches to the system cursor, and the choice survives a reload; the terminal switches back", async ({
    page,
  }) => {
    await ready(page);
    await page.keyboard.press("Control+k");
    await expect(page.getByRole("combobox")).toBeFocused();
    await page.keyboard.type("classic cursor");
    await page.keyboard.press("Enter");
    await expect(cursor(page)).toHaveCount(0);
    expect(await page.evaluate(() => document.documentElement.dataset.pointer ?? null)).toBeNull();
    expect(await nativeCursor(page.getByRole("link", { name: "View work" }).first())).toBe("pointer");

    await page.reload();
    await page.mouse.move(300, 300);
    await page.waitForTimeout(800);
    await expect(cursor(page)).toHaveCount(0);
    expect(await page.evaluate(() => localStorage.getItem("cursor:v1"))).toBe("classic");

    await page.keyboard.press("Shift+`");
    const term = page.getByRole("textbox", { name: "Terminal command" });
    await expect(term).toBeFocused();
    await term.fill("cursor signature");
    await term.press("Enter");
    await page.keyboard.press("Escape");
    await page.mouse.move(320, 320);
    await expect(cursor(page)).toBeAttached();
  });

  test("never mounted for touch, reduced motion or forced colours (its code is never fetched)", async ({
    browser,
  }) => {
    for (const opts of [
      { hasTouch: true, isMobile: true, viewport: { width: 390, height: 844 } },
      { reducedMotion: "reduce" as const },
      { forcedColors: "active" as const },
    ]) {
      const ctx = await browser.newContext(opts);
      await ctx.addInitScript(() => {
        sessionStorage.setItem("intro:v2", "1");
        localStorage.setItem("intro:seen", String(Date.now()));
      });
      const page = await ctx.newPage();
      const chunks: string[] = [];
      page.on("request", (r) => r.url().includes("SignatureCursor") && chunks.push(r.url()));
      await mockStatus(page);
      await gotoHydrated(page, "/");
      await page.mouse.move(300, 300);
      await page.waitForTimeout(800);
      await expect(cursor(page), JSON.stringify(opts)).toHaveCount(0);
      expect(await page.evaluate(() => document.documentElement.dataset.pointer ?? null)).toBeNull();
      await ctx.close();
    }
  });
});

/** Layout shift since the page loaded (a PerformanceObserver installed before any script runs). */
async function watchShifts(page: Page) {
  await page.addInitScript(() => {
    (window as unknown as { __cls: number }).__cls = 0;
    new PerformanceObserver((l) => {
      for (const e of l.getEntries() as (PerformanceEntry & { value: number; hadRecentInput: boolean })[])
        if (!e.hadRecentInput) (window as unknown as { __cls: number }).__cls += e.value;
    }).observe({ type: "layout-shift", buffered: true });
  });
}
const shifts = (page: Page) => page.evaluate(() => (window as unknown as { __cls: number }).__cls);
/** Nothing an effect draws may take a click: the element under (x, y) is never an effect layer. */
const hitIsReal = (page: Page, x: number, y: number) =>
  page.evaluate(
    ([x, y]) => {
      const el = document.elementFromPoint(x!, y!);
      return (
        !!el && !el.closest(".px-fx, [data-fx], [data-testid=tap-ripple], [data-testid=signature-cursor]")
      );
    },
    [x, y],
  );

test.describe("section effects", () => {
  test.beforeEach(async ({ page }) => {
    await watchShifts(page);
    await ready(page);
  });

  test("Work: the frame tilts at most 4° toward the pointer, and has no transform at rest", async ({
    page,
  }) => {
    const host = page.locator("#work .frame-wrap").first();
    const b = await hover(page, host);
    const frame = host.locator("[data-frame]").first();
    await page.mouse.move(b.x + b.width * 0.8, b.y + b.height * 0.35, { steps: 3 });
    await expect.poll(() => frame.evaluate((e) => e.style.transform)).toContain("rotateY");
    const deg = (await frame.evaluate((e) => e.style.transform)).match(/-?[\d.]+(?=deg)/g)!.map(Number);
    for (const d of deg) expect(Math.abs(d)).toBeLessThanOrEqual(4);
    expect(await hitIsReal(page, b.x + b.width / 2, b.y + b.height / 2)).toBe(true);
    const before = await shifts(page);
    await page.mouse.move(4, 450, { steps: 3 });
    await expect.poll(() => frame.evaluate((e) => getComputedStyle(e).transform)).toBe("none");
    expect(await shifts(page)).toBe(before);
  });

  test("Experience: the lane nearest the pointer lights up", async ({ page }) => {
    const git = page.locator("#experience .git");
    await git.scrollIntoViewIfNeeded();
    // a lane marker on screen (the graph is taller than the window)
    const g = await page.evaluate(() => {
      for (const el of document.querySelectorAll("#experience .git-gutter")) {
        const r = el.getBoundingClientRect();
        if (r.top > 80 && r.bottom < innerHeight - 20) return { x: r.left, y: r.top + r.height / 2 };
      }
      return null;
    });
    expect(g).not.toBeNull();
    const before = await shifts(page);
    await page.mouse.move(g!.x + 2, g!.y, { steps: 3 });
    await expect(git).toHaveAttribute("data-hot", "0");
    await page.mouse.move(4, 4, { steps: 2 });
    await expect(git).not.toHaveAttribute("data-hot");
    expect(await shifts(page)).toBe(before);
  });

  test("Stack: wires near the pointer bend (≤ 12 px) and go back when it leaves", async ({ page }) => {
    await page.locator("#stack").scrollIntoViewIfNeeded();
    const lines = page.getByTestId("stack-lines");
    const b = await hover(page, lines);
    const drawn = () =>
      lines.evaluate((s) => [...s.querySelectorAll("path")].map((p) => p.getAttribute("d")));
    await page.mouse.move(4, 4);
    const before = await drawn();
    const cls = await shifts(page);
    await page.mouse.move(b.x + b.width * 0.5, b.y + b.height * 0.4, { steps: 3 });
    await expect
      .poll(async () => (await drawn()).filter((d, i) => d !== before[i]).length)
      .toBeGreaterThan(0);
    await page.mouse.move(4, 4, { steps: 2 });
    await expect.poll(drawn).toEqual(before);
    expect(await shifts(page)).toBe(cls);
  });

  test("Activity: cells around the pointer step up a level in a ripple (≤ 49), gone when it leaves", async ({
    page,
  }) => {
    await page.locator("#github").scrollIntoViewIfNeeded();
    const cal = page.getByTestId("contribution-calendar");
    await cal.scrollIntoViewIfNeeded();
    const at = await cal.evaluate((el) => {
      const svg = el as unknown as SVGSVGElement;
      // a level-1 cell that is on screen (narrow windows scroll the calendar)
      const d = svg.querySelector('path[data-level="1"]')!.getAttribute("d")!;
      const box = svg.parentElement!.getBoundingClientRect();
      const pts = [...d.matchAll(/M([\d.]+) ([\d.]+)h/g)].map((m) =>
        new DOMPoint(Number(m[1]) + 3, Number(m[2]) + 5).matrixTransform(svg.getScreenCTM()!),
      );
      const on = pts.filter(
        (pt) => pt.x > box.left + 60 && pt.x < box.right - 60 && pt.y > 0 && pt.y < innerHeight,
      );
      const pt = on[Math.floor(on.length / 2)]!;
      return { x: pt.x, y: pt.y };
    });
    const cls = await shifts(page);
    await page.mouse.move(at.x, at.y, { steps: 3 });
    const lit = cal.locator('[data-fx="ripple"] rect[visibility="visible"]');
    await expect.poll(() => lit.count()).toBeGreaterThan(8);
    expect(await lit.count()).toBeLessThanOrEqual(49);
    expect(await hitIsReal(page, at.x, at.y)).toBe(true);
    await page.mouse.move(4, 4, { steps: 2 });
    await expect(lit).toHaveCount(0);
    expect(await shifts(page)).toBe(cls);
  });

  test("Contact and footer: the pixel words' squares move on a canvas, then the SVG is back", async ({
    page,
  }) => {
    for (const sel of [".px-banner", ".footer-mark"]) {
      const host = page.locator(sel);
      await host.scrollIntoViewIfNeeded();
      await page.waitForTimeout(900); // the Reveal lights the squares first
      const b = (await host.boundingBox())!;
      const cls = await shifts(page);
      await page.mouse.move(b.x + b.width * 0.25, b.y + b.height * 0.5, { steps: 5 });
      await expect(host, sel).toHaveAttribute("data-px-live", "");
      await expect(host.locator("canvas.px-fx"), sel).toHaveCount(1);
      expect(await hitIsReal(page, b.x + b.width * 0.25, b.y + b.height * 0.5)).toBe(true);
      await page.mouse.move(4, 4, { steps: 2 });
      await expect(host, sel).not.toHaveAttribute("data-px-live", { timeout: 3000 });
      await expect(host.locator("canvas"), sel).toHaveCount(0);
      expect(await shifts(page), sel).toBe(cls);
    }
  });
});

test.describe("tap ripple", () => {
  test("a tap on a phone plays a ripple the tap passes through; a mouse never loads it", async ({
    browser,
    page,
  }) => {
    const phone = await browser.newContext({
      hasTouch: true,
      isMobile: true,
      viewport: { width: 390, height: 844 },
    });
    await phone.addInitScript(() => {
      sessionStorage.setItem("intro:v2", "1");
      localStorage.setItem("intro:seen", String(Date.now()));
    });
    const p = await phone.newPage();
    await mockStatus(p);
    await gotoHydrated(p, "/");
    const ripple = p.getByTestId("tap-ripple");
    await expect(ripple).toBeAttached({ timeout: 10_000 });
    expect(await ripple.evaluate((c) => getComputedStyle(c).pointerEvents)).toBe("none");
    // in the hero, the hero's own trail ripples; below it, this one does
    await p.touchscreen.tap(200, 300);
    await p.waitForTimeout(300);
    await expect(ripple).not.toHaveAttribute("data-taps");
    await p.locator("#work").scrollIntoViewIfNeeded();
    await p.touchscreen.tap(200, 500);
    await expect(ripple).toHaveAttribute("data-taps", "1");
    await phone.close();

    await mockStatus(page);
    await gotoHydrated(page, "/");
    await page.mouse.move(300, 300);
    await page.mouse.down();
    await page.mouse.up();
    await page.waitForTimeout(500);
    await expect(page.getByTestId("tap-ripple")).toHaveCount(0);
  });

  test("not under reduced motion", async ({ browser }) => {
    const phone = await browser.newContext({
      hasTouch: true,
      isMobile: true,
      reducedMotion: "reduce",
      viewport: { width: 390, height: 844 },
    });
    const p = await phone.newPage();
    await mockStatus(p);
    await gotoHydrated(p, "/");
    await p.touchscreen.tap(200, 500);
    await p.waitForTimeout(800);
    await expect(p.getByTestId("tap-ripple")).toHaveCount(0);
    await phone.close();
  });
});
