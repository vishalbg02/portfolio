import AxeBuilder from "@axe-core/playwright";
import { type Locator, type Page } from "@playwright/test";
import { expect, test } from "./fixtures";
import { gotoHydrated, gotoReady } from "./helpers";

const mockStatus = (page: Page) =>
  page.route("**/api/status", (r) => r.fulfill({ json: { checkedAt: "", statuses: {} } }));
const cursor = (page: Page) => page.getByTestId("site-cursor");

async function ready(page: Page, url = "/") {
  await mockStatus(page);
  await gotoHydrated(page, url);
  await expect(cursor(page)).toBeAttached({ timeout: 10_000 });
  let dx = 0;
  await expect(async () => {
    dx = (dx + 3) % 12;
    await page.mouse.move(6 + dx, 420);
    await expect(cursor(page)).toHaveCSS("opacity", "1", { timeout: 500 });
  }).toPass({ timeout: 10_000 });
}
async function hover(page: Page, el: Locator, dx = 0.5) {
  await el.scrollIntoViewIfNeeded();
  const b = (await el.boundingBox())!;
  await page.mouse.move(b.x + b.width * dx, b.y + b.height / 2, { steps: 3 });
  return b;
}
const ring = (page: Page) =>
  cursor(page).evaluate((s) => {
    const r = s.querySelector(".cur-ring")!.getBoundingClientRect();
    return { x: r.left, y: r.top, w: r.width, h: r.height };
  });
const nativeCursor = (el: Locator) => el.evaluate((e) => getComputedStyle(e).cursor);

test.describe("site cursor", () => {
  test("no ghost before the pointer arrives; then a dot and a ring follow it and the system cursor hides", async ({
    page,
  }) => {
    await mockStatus(page);
    await gotoHydrated(page, "/");
    await expect(cursor(page)).toBeAttached({ timeout: 10_000 });
    await expect(cursor(page)).toHaveAttribute("data-mode", "hidden");
    await expect(cursor(page)).toHaveCSS("opacity", "0");
    expect(await page.evaluate(() => document.documentElement.dataset.pointer ?? null)).toBeNull();

    await ready(page);
    await expect(cursor(page)).toHaveAttribute("data-mode", "default");
    expect(await page.evaluate(() => document.documentElement.dataset.pointer)).toBe("custom");
    await page.mouse.move(40, 460, { steps: 4 });
    await expect
      .poll(async () => {
        const r = await ring(page);
        return Math.hypot(r.x + r.w / 2 - 40, r.y + r.h / 2 - 460);
      })
      .toBeLessThan(1.5);
    const dot = await cursor(page).evaluate((s) => {
      const r = s.querySelector(".cur-dot")!.getBoundingClientRect();
      return { x: r.left + r.width / 2, y: r.top + r.height / 2 };
    });
    expect(Math.abs(dot.x - 40)).toBeLessThan(1);
    expect(Math.abs(dot.y - 460)).toBeLessThan(1);
    expect(await cursor(page).evaluate((s) => getComputedStyle(s).pointerEvents)).toBe("none");
  });

  test("over a link it turns into an arrow; over a button the ring wraps the button and leans with the magnet", async ({
    page,
  }) => {
    await ready(page);
    const link = page.getByRole("link", { name: "View work" }).first();
    const lb = await hover(page, link);
    await expect(cursor(page)).toHaveAttribute("data-mode", "link");
    expect(await nativeCursor(link)).toBe("none");
    expect(
      await page.evaluate(({ x, y }) => document.elementFromPoint(x, y)?.closest("a")?.textContent, {
        x: lb.x + lb.width / 2,
        y: lb.y + lb.height / 2,
      }),
    ).toContain("View work");
    await page.mouse.move(lb.x + lb.width * 0.95, lb.y + lb.height / 2, { steps: 2 });
    await expect
      .poll(() => link.evaluate((e) => parseFloat(getComputedStyle(e).translate.split(" ")[0]!) || 0))
      .toBeGreaterThan(0.5);

    const button = page.getByRole("button", { name: "Display and sound settings" });
    const b = await hover(page, button);
    await expect(cursor(page)).toHaveAttribute("data-mode", "button");
    await expect(cursor(page)).not.toHaveAttribute("data-labelled");
    expect(await link.evaluate((e) => e.style.getPropertyValue("--cursor-pull-x"))).toBe("");
    await expect(cursor(page)).toHaveAttribute("data-framed", "");
    await expect
      .poll(async () => {
        const r = await ring(page);
        return Math.max(Math.abs(r.w - (b.width + 12)), Math.abs(r.h - (b.height + 12)));
      })
      .toBeLessThanOrEqual(1.5);
    await page.mouse.move(b.x + b.width - 1, b.y + b.height / 2, { steps: 2 });
    await expect
      .poll(async () => {
        const r = await ring(page);
        return r.x + r.w / 2 - (b.x + b.width / 2);
      })
      .toBeGreaterThan(0.5);
  });

  test("names what it is over: copy turns into Copied, and the label leaves with the pointer", async ({
    page,
    context,
  }) => {
    await context.grantPermissions(["clipboard-read", "clipboard-write"]);
    await ready(page);
    const copy = page.locator("#contact").getByRole("button", { name: /Email/ }).first();
    await hover(page, copy);
    await expect(cursor(page)).toHaveAttribute("data-mode", "copy");
    await expect(cursor(page).locator(".cur-label")).toHaveText("Copy");
    await copy.click();
    await expect(cursor(page).locator(".cur-label")).toHaveText("Copied ✓");
    await expect(cursor(page)).toHaveAttribute("data-flash", "");
    await expect(cursor(page)).not.toHaveAttribute("data-flash", { timeout: 3000 });
    await page.mouse.move(page.viewportSize()!.width - 4, 450, { steps: 2 });
    await expect(cursor(page)).toHaveAttribute("data-mode", "default");
    await expect(cursor(page).locator(".cur-label")).toHaveText("");
  });

  test("over reading text it becomes a bar the height of the line", async ({ page }) => {
    await ready(page);
    const p = page
      .locator("#hero p, main p")
      .filter({ hasText: /developer/i })
      .first();
    await hover(page, p, 0.2);
    await expect(cursor(page)).toHaveAttribute("data-mode", "text");
    const lh = await p.evaluate((e) => parseFloat(getComputedStyle(e).lineHeight));
    await expect
      .poll(() => cursor(page).evaluate((s) => s.querySelector(".cur-dot")!.getBoundingClientRect().height))
      .toBeCloseTo(Math.round(lh), 0);
  });

  test("the system cursor comes back in every text input, select, iframe and over selected text", async ({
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
      await expect(cursor(page), what).toHaveAttribute("data-mode", "native");
      await expect(cursor(page), what).toHaveCSS("opacity", "0");
      expect(await nativeCursor(field), what).toBe("text");
    }
    await page.keyboard.press("Escape");

    await page.evaluate(() => {
      const box = document.createElement("div");
      box.id = "cursor-probe";
      box.style.cssText = "position:fixed;left:20px;top:120px;z-index:50;background:#111;padding:8px";
      box.innerHTML =
        '<select aria-label="probe"><option>a</option></select><iframe title="probe" srcdoc="<p>hi</p>" style="display:block;width:160px;height:80px"></iframe><p id="probe-text">Some words to select</p>';
      document.body.append(box);
    });
    for (const sel of ["#cursor-probe select", "#cursor-probe iframe"]) {
      const el = page.locator(sel);
      await hover(page, el);
      await expect(cursor(page), sel).toHaveAttribute("data-mode", "native");
      expect(await nativeCursor(el), sel).toBe("auto");
      expect(await page.evaluate(() => document.documentElement.dataset.pointer), sel).toBe("custom");
    }
    const text = page.locator("#probe-text");
    await hover(page, text);
    await expect(cursor(page)).toHaveAttribute("data-mode", "text");
    await text.evaluate((el) => document.getSelection()!.selectAllChildren(el));
    await expect(cursor(page)).toHaveAttribute("data-mode", "native");
    expect(await nativeCursor(text)).toBe("auto");
    await page.evaluate(() => document.getSelection()!.removeAllRanges());
    await expect(cursor(page)).toHaveAttribute("data-mode", "text");

    await gotoReady(page, "/now");
    await page.mouse.move(300, 300);
    await page.keyboard.press("Shift+`");
    const term = page.getByRole("textbox", { name: "Terminal command" });
    await expect(term).toBeFocused();
    await hover(page, term, 0.3);
    await expect(cursor(page)).toHaveAttribute("data-mode", "native");
    expect(await nativeCursor(term)).toBe("text");
  });

  test("stays above an open popover and never takes its clicks", async ({ page }) => {
    await ready(page);
    await page.getByRole("button", { name: "Display and sound settings" }).click();
    const panel = page.getByRole("dialog", { name: "Settings" });
    await expect(panel).toBeVisible();
    const pb = await hover(page, panel, 0.5);
    await expect(cursor(page)).not.toHaveAttribute("data-mode", "hidden");
    expect(await cursor(page).evaluate((s) => s.matches(":popover-open"))).toBe(true);
    expect(
      await page.evaluate(
        ({ x, y }) => !!document.elementFromPoint(x, y)?.closest("[data-testid=site-cursor]"),
        { x: pb.x + pb.width / 2, y: pb.y + pb.height / 2 },
      ),
    ).toBe(false);
    const order = await page.evaluate(() => {
      const layers = [...document.querySelectorAll(":popover-open")];
      return layers.map((l) => (l as HTMLElement).dataset.testid ?? l.id);
    });
    expect(order.at(-1)).toBe("site-cursor");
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

  test("a press dips the ring and sends a ripple; the cursor is hidden from assistive tech", async ({
    page,
  }) => {
    await ready(page);
    await page.mouse.move(40, 460);
    await page.mouse.down();
    await expect(cursor(page)).toHaveAttribute("data-pressed", "");
    expect(
      await cursor(page).evaluate((s) =>
        [...s.querySelectorAll(".cur-ripple")].reduce((n, r) => n + r.getAnimations().length, 0),
      ),
    ).toBeGreaterThan(0);
    await page.mouse.up();
    await expect(cursor(page)).not.toHaveAttribute("data-pressed");
    await expect(cursor(page)).toHaveAttribute("aria-hidden", "true");
    await hover(page, page.getByRole("link", { name: "View work" }).first());
    const v = (
      await new AxeBuilder({ page })
        .include("[data-testid=site-cursor]")
        .withTags(["wcag2a", "wcag2aa", "wcag21aa"])
        .analyze()
    ).violations;
    expect(v.filter((x) => x.impact === "serious" || x.impact === "critical")).toEqual([]);
  });

  test("costs well under a millisecond a frame while the pointer moves", async ({ page }) => {
    test.setTimeout(60_000);
    await page.addInitScript(() => {
      const w = window as unknown as { __frames: number };
      w.__frames = 0;
      const raf = window.requestAnimationFrame.bind(window);
      window.requestAnimationFrame = (cb) =>
        raf((t) => {
          w.__frames++;
          cb(t);
        });
    });
    await ready(page);
    const chunk = await page.evaluate(async () => {
      for (const r of performance.getEntriesByType("resource")) {
        if (!r.name.endsWith(".js")) continue;
        const text = await (await fetch(r.name)).text();
        if (text.includes("site-cursor")) return r.name;
      }
      return null;
    });
    expect(chunk).not.toBeNull();
    await page.locator("#experience").scrollIntoViewIfNeeded();
    await page.mouse.move(4, 4);
    const cdp = await page.context().newCDPSession(page);
    await cdp.send("Profiler.enable");
    await cdp.send("Profiler.setSamplingInterval", { interval: 50 });
    await page.evaluate(() => ((window as unknown as { __frames: number }).__frames = 0));
    await cdp.send("Profiler.start");
    for (let i = 0; i < 3; i++) {
      await page.mouse.move(1200, 120 + i * 20, { steps: 15 });
      await page.mouse.move(60, 160 + i * 20, { steps: 15 });
    }
    const { profile } = await cdp.send("Profiler.stop");
    const frames = await page.evaluate(() => (window as unknown as { __frames: number }).__frames);
    const parent = new Map<number, number>();
    for (const n of profile.nodes) for (const c of n.children ?? []) parent.set(c, n.id);
    const url = new Map(profile.nodes.map((n) => [n.id, n.callFrame.url]));
    const inCursor = (id: number | undefined): boolean =>
      id !== undefined && (url.get(id) === chunk || inCursor(parent.get(id)));
    let us = 0;
    profile.samples!.forEach((id, k) => {
      if (inCursor(id)) us += profile.timeDeltas![k] ?? 0;
    });
    const perFrame = us / 1000 / Math.max(1, frames);
    test.info().annotations.push({
      type: "cursor frame cost",
      description: `${frames} frames, ${(us / 1000).toFixed(2)} ms in the cursor chunk, ${perFrame.toFixed(3)} ms per frame`,
    });
    expect(frames).toBeGreaterThan(20);
    expect(perFrame).toBeLessThan(1);
  });
});

test.describe("cursor styles", () => {
  test("Settings switches between Standard, Minimal dot and Native, and the choice survives a reload", async ({
    page,
  }) => {
    await ready(page);
    await page.getByRole("button", { name: "Display and sound settings" }).click();
    const panel = page.getByRole("dialog", { name: "Settings" });
    await panel.getByRole("radio", { name: "Minimal dot" }).click();
    await expect(cursor(page)).toHaveAttribute("data-look", "minimal");
    await expect(cursor(page).locator(".cur-ring")).toBeHidden();
    await panel.getByRole("radio", { name: "Native" }).click();
    await expect(cursor(page)).toHaveCount(0);
    expect(await page.evaluate(() => document.documentElement.dataset.pointer ?? null)).toBeNull();
    expect(await page.evaluate(() => localStorage.getItem("cursor:v1"))).toBe("native");
    await page.reload();
    await page.mouse.move(300, 300);
    await page.waitForTimeout(800);
    await expect(cursor(page)).toHaveCount(0);
    await page.getByRole("button", { name: "Display and sound settings" }).click();
    await page.getByRole("dialog", { name: "Settings" }).getByRole("radio", { name: "Standard" }).click();
    await page.mouse.move(320, 320);
    await expect(cursor(page)).toHaveAttribute("data-look", "standard");
  });

  test("the palette switches to the system cursor; the terminal switches back", async ({ page }) => {
    await ready(page);
    await page.keyboard.press("Control+k");
    await expect(page.getByRole("combobox")).toBeFocused();
    await page.keyboard.type("system cursor");
    await page.keyboard.press("Enter");
    await expect(cursor(page)).toHaveCount(0);
    expect(await nativeCursor(page.getByRole("link", { name: "View work" }).first())).toBe("pointer");

    await page.keyboard.press("Shift+`");
    const term = page.getByRole("textbox", { name: "Terminal command" });
    await expect(term).toBeFocused();
    await term.fill("cursor standard");
    await term.press("Enter");
    await page.keyboard.press("Escape");
    await page.mouse.move(320, 320);
    await expect(cursor(page)).toBeAttached();
  });

  test("a visitor who chose the old classic cursor keeps the system pointer", async ({ page }) => {
    await page.addInitScript(() => localStorage.setItem("cursor:v1", "classic"));
    await mockStatus(page);
    await gotoHydrated(page, "/");
    await page.mouse.move(300, 300);
    await page.waitForTimeout(800);
    await expect(cursor(page)).toHaveCount(0);
  });

  test("reduced motion gets a plain dot: no ring, no spring, no ripple", async ({ browser }) => {
    const ctx = await browser.newContext({ reducedMotion: "reduce" });
    await ctx.addInitScript(() => {
      sessionStorage.setItem("intro:v2", "1");
      localStorage.setItem("intro:seen", String(Date.now()));
    });
    const page = await ctx.newPage();
    await ready(page);
    await expect(cursor(page)).toHaveAttribute("data-look", "plain");
    await expect(cursor(page).locator(".cur-ring")).toBeHidden();
    await page.mouse.move(500, 300);
    await expect
      .poll(() =>
        cursor(page).evaluate((s) => {
          const r = s.querySelector(".cur-dot")!.getBoundingClientRect();
          return Math.round(r.left + r.width / 2);
        }),
      )
      .toBe(500);
    await page.mouse.down();
    expect(
      await cursor(page).evaluate((s) =>
        [...s.querySelectorAll(".cur-ripple")].reduce((n, r) => n + r.getAnimations().length, 0),
      ),
    ).toBe(0);
    await page.mouse.up();
    await ctx.close();
  });

  test("never mounted for touch or forced colours (its code is never fetched)", async ({ browser }) => {
    for (const opts of [
      { hasTouch: true, isMobile: true, viewport: { width: 390, height: 844 } },
      { forcedColors: "active" as const },
    ]) {
      const ctx = await browser.newContext(opts);
      await ctx.addInitScript(() => {
        sessionStorage.setItem("intro:v2", "1");
        localStorage.setItem("intro:seen", String(Date.now()));
      });
      const page = await ctx.newPage();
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
      return !!el && !el.closest(".px-fx, [data-fx], [data-testid=tap-ripple], [data-testid=site-cursor]");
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

  test("Experience: a tooltip follows the pointer along the graph with the nearest commit, and leaves with it", async ({
    page,
  }) => {
    const git = page.locator("#experience .git");
    await git.scrollIntoViewIfNeeded();
    const commit = page.locator("#experience .g-commit").first();
    await commit.scrollIntoViewIfNeeded();
    const c = (await commit.boundingBox())!;
    const gutter = (await page.locator("#experience .git-gutter").first().boundingBox())!;
    const cls = await shifts(page);
    await page.mouse.move(gutter.x + 3, c.y + 10, { steps: 3 });
    const tip = page.locator(".exp-tip");
    await expect(tip).toHaveAttribute("data-on", "");
    const hash = (await commit.getAttribute("data-commit"))!;
    await expect(tip.locator("code")).toHaveText(hash);
    await expect(page.locator(".exp-marker")).toHaveAttribute("data-on", "");
    await page.mouse.move(gutter.x + 3, c.y + 30, { steps: 2 });
    const t = (await tip.boundingBox())!;
    expect(t.x).toBeGreaterThan(gutter.x);
    expect(t.y).toBeGreaterThan(c.y + 30);
    await page.mouse.move(page.viewportSize()!.width - 4, 450, { steps: 2 });
    await expect(tip).not.toHaveAttribute("data-on");
    expect(await shifts(page)).toBe(cls);
  });

  test("Stack: nodes near the pointer drift toward it (≤ 10 px) and settle back; the cursor says Pin, then Unpin", async ({
    page,
  }) => {
    await page.locator("#stack").scrollIntoViewIfNeeded();
    const map = page.locator("[data-constellation]");
    await map.scrollIntoViewIfNeeded();
    const node = map.locator("[data-cnode]").first();
    const b = (await node.boundingBox())!;
    const cls = await shifts(page);
    const pulled = () =>
      map.evaluate((m) =>
        Math.max(
          0,
          ...[...m.querySelectorAll<HTMLElement>("[data-cnode]")].map((e) => {
            const [x = 0, y = 0] = (e.style.translate || "0px").split(" ").map((v) => parseFloat(v) || 0);
            return Math.hypot(x, y);
          }),
        ),
      );
    await page.mouse.move(b.x + b.width + 30, b.y + b.height / 2, { steps: 4 });
    await expect.poll(pulled).toBeGreaterThan(0.5);
    expect(await pulled()).toBeLessThanOrEqual(10.5);
    await page.mouse.move(b.x + b.width / 2, b.y + b.height / 2, { steps: 2 });
    await expect(cursor(page).locator(".cur-label")).toHaveText("Pin");
    await page.mouse.down();
    await page.mouse.up();
    await expect(node).toHaveAttribute("aria-pressed", "true");
    await expect(cursor(page).locator(".cur-label")).toHaveText("Unpin");
    await page.mouse.move(page.viewportSize()!.width - 4, 450, { steps: 3 });
    await expect.poll(pulled).toBeLessThan(0.5);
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
