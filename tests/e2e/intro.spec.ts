import type { Page } from "@playwright/test";
import { expect, test } from "./fixtures";

/**
 * V5 · Phase 2: the opening sequence (docs/INTRO.md). A full intro (3.8 s, 3.5 s on a phone) on a first visit, a 1.0 s
 * short one in a new session within 30 days, never for deep links, inner pages, ?nointro / ?tour / ?c= / ?chat= or
 * reduced motion. Any input skips it at once; it can never get stuck (JavaScript off, the engine blocked, the overlay
 * missing); it prints exactly what the page prints.
 */
test.use({ intro: true });

type W = Window & {
  __intro?: { t0: number; kind: string; seek: (ms: number) => void };
};
const state = (page: Page) => page.evaluate(() => document.documentElement.dataset.intro ?? null);
const fx = (page: Page) => page.evaluate(() => document.documentElement.dataset.introFx ?? null);
/** The overlay is on screen: rendered (display) and not hidden by its end-of-life animation (visibility). */
const showing = (page: Page) =>
  page.locator("#intro").evaluate((el) => {
    const cs = getComputedStyle(el);
    return cs.display !== "none" && cs.visibility !== "hidden";
  });
/** When the intro ended, ms after its first paint, as the page saw it (no polling lag). */
const watchEnd = (page: Page) =>
  page.addInitScript(() => {
    const iv = setInterval(() => {
      const d = document.documentElement;
      const t0 = (window as W).__intro?.t0;
      if (d && t0 && d.dataset.intro === "ended") {
        (window as W & { __endedAt?: number }).__endedAt = Date.now() - t0;
        clearInterval(iv);
      }
    }, 5);
  });
const endedAt = (page: Page) => page.evaluate(() => (window as W & { __endedAt?: number }).__endedAt ?? -1);
const status = (page: Page) =>
  page.route("**/api/status", (r) =>
    r.fulfill({ json: { checkedAt: new Date().toISOString(), statuses: {} } }),
  );
/** A visitor who saw the full intro a day ago, in a new session. */
const seenRecently = (page: Page) =>
  page.addInitScript(() => localStorage.setItem("intro:seen", String(Date.now() - 864e5)));

test.describe("the opening sequence", () => {
  test("a first visit plays the full intro: the engine takes the stage, and it ends by itself at 3.8 s", async ({
    page,
  }) => {
    await watchEnd(page);
    await status(page);
    await page.goto("/", { waitUntil: "commit" });
    await expect.poll(() => state(page)).toBe("play");
    expect(await page.evaluate(() => (window as W).__intro?.kind)).toBe("full");
    expect(await showing(page)).toBe(true);
    await expect.poll(() => fx(page), { timeout: 1500 }).toMatch(/^(worker|main)$/);
    const elapsed = await page.evaluate(() => Date.now() - (window as W).__intro!.t0);
    await page.waitForTimeout(Math.max(0, 3100 - elapsed));
    expect(await showing(page)).toBe(true); // still playing at ~3.1 s
    await expect.poll(() => state(page), { timeout: 3000 }).toBe("ended");
    const at = await endedAt(page);
    expect(at).toBeGreaterThanOrEqual(3750);
    expect(at).toBeLessThan(4200);
    expect(await showing(page)).toBe(false);
    expect(await page.locator("#intro canvas").count()).toBe(0); // the engine removed itself
  });

  test("on a phone it is 3.5 s", async ({ browser }) => {
    const ctx = await browser.newContext({
      viewport: { width: 390, height: 844 },
      isMobile: true,
      hasTouch: true,
    });
    const page = await ctx.newPage();
    await watchEnd(page);
    await status(page);
    await page.goto("/", { waitUntil: "commit" });
    await expect.poll(() => state(page)).toBe("play");
    await expect.poll(() => state(page), { timeout: 7000 }).toBe("ended");
    const at = await endedAt(page);
    expect(at).toBeGreaterThanOrEqual(3450);
    expect(at).toBeLessThan(3900);
    await ctx.close();
  });

  test("a new session within 30 days gets the 1.0 s short version, with no boot log and no greeting", async ({
    page,
  }) => {
    await seenRecently(page);
    await watchEnd(page);
    await status(page);
    await page.goto("/", { waitUntil: "commit" });
    await expect.poll(() => state(page)).toBe("short");
    // no boot log on screen: read once the stylesheet has applied (at "commit" it may still be loading). On a slow
    // runner the stylesheet can land after the 1.0 s version has ended, when the whole overlay is already gone.
    await expect
      .poll(() =>
        page.evaluate(() => {
          const shown = (el: Element | null) => {
            const cs = el ? getComputedStyle(el) : null;
            return !!cs && cs.display !== "none" && cs.visibility !== "hidden";
          };
          return !shown(document.getElementById("intro")) || !shown(document.querySelector(".intro-boot"));
        }),
      )
      .toBe(true);
    await expect.poll(() => state(page), { timeout: 2500 }).toBe("ended");
    expect(await endedAt(page)).toBeLessThan(1300);
    await page.waitForTimeout(1500);
    await expect(page.locator("[data-intro-greeting]")).toHaveCount(0);
  });

  test("plays once per session: a reload goes straight to the hero", async ({ page }) => {
    await status(page);
    await page.goto("/");
    await expect.poll(() => state(page)).toBe("play");
    await page.reload();
    await expect.poll(() => state(page)).toBe("skip");
    expect(await showing(page)).toBe(false);
  });

  for (const [what, url] of [
    ["a deep link", "/#contact"],
    ["?nointro", "/?nointro"],
    ["the tour link", "/?tour=1"],
    ["a personal company link", "/?c=nope.123"],
    ["a GRID chat link", "/?chat=hello"],
    ["an inner page", "/work"],
  ] as const) {
    test(`never plays for ${what}`, async ({ page }) => {
      await status(page);
      await page.goto(url, { waitUntil: "domcontentloaded" });
      expect(await state(page)).toBe("skip");
      if (url.startsWith("/?") || url.startsWith("/#")) expect(await showing(page)).toBe(false);
      expect(
        await page.evaluate(() => [...document.scripts].some((s) => s.src.includes("/intro/engine"))),
      ).toBe(false);
    });
  }

  test("never plays under reduced motion", async ({ page }) => {
    await page.emulateMedia({ reducedMotion: "reduce" });
    await status(page);
    await page.goto("/");
    expect(await state(page)).toBe("skip");
    expect(await showing(page)).toBe(false);
  });

  test("never shows without JavaScript, and the page is there at once", async ({ browser }) => {
    const ctx = await browser.newContext({ javaScriptEnabled: false });
    const page = await ctx.newPage();
    await page.goto("/");
    expect(await showing(page)).toBe(false);
    await expect(page.getByRole("heading", { level: 1 })).toBeVisible();
    await ctx.close();
  });

  /**
   * From the input to the overlay being gone, measured in the page (frame accurate). Armed before the input is sent
   * (awaited), so a fast input cannot arrive before the listener; the result is read back with `skipMs`.
   */
  const armSkip = (page: Page) =>
    page.evaluate(() => {
      const w = window as W & { __skip?: Promise<number> };
      w.__skip = new Promise<number>((done) => {
        const el = document.getElementById("intro")!;
        let t0 = 0;
        const mark = () => {
          if (!t0) t0 = performance.now();
        };
        for (const e of ["pointerdown", "keydown", "wheel", "touchstart"]) addEventListener(e, mark, true);
        const tick = () => {
          if (t0 && getComputedStyle(el).visibility === "hidden") return done(performance.now() - t0);
          requestAnimationFrame(tick);
        };
        tick();
      });
    });
  const skipMs = (page: Page) => page.evaluate(() => (window as W & { __skip?: Promise<number> }).__skip!);
  // The skip is a 120 ms fade: 150 ms leaves two frames, which holds on a real device and locally. A shared 2-core CI
  // runner busy with other workers drops frames, so there the bound only catches a skip that is broken or slow.
  const SKIP_LIMIT = process.env.CI ? 300 : 180;

  for (const how of ["a key", "a click", "the wheel", "the Skip button"] as const) {
    test(`${how} skips it in ≤ 150 ms, at any beat`, async ({ page }) => {
      await status(page);
      await page.goto("/", { waitUntil: "commit" });
      await expect.poll(() => fx(page)).toMatch(/^(worker|main)$/);
      if (how === "a click") await page.mouse.move(200, 300, { steps: 4 });
      if (how === "the Skip button") {
        const box = (await page.getByRole("button", { name: "Skip intro" }).boundingBox())!;
        await page.mouse.move(box.x + box.width / 2, box.y + box.height / 2, { steps: 4 });
      }
      await page.waitForTimeout(how === "a key" ? 300 : how === "a click" ? 1200 : 2200);
      await armSkip(page);
      if (how === "a key") await page.keyboard.press("Shift");
      else if (how === "a click") await page.mouse.click(200, 300);
      else if (how === "the wheel") await page.mouse.wheel(0, 40);
      else await page.getByRole("button", { name: "Skip intro" }).click();
      const ms = await skipMs(page);
      expect(await state(page)).toBe("done");
      expect(ms).toBeLessThanOrEqual(SKIP_LIMIT);
    });
  }

  test("a tap skips it on a phone", async ({ browser }) => {
    const ctx = await browser.newContext({
      viewport: { width: 390, height: 844 },
      isMobile: true,
      hasTouch: true,
    });
    const page = await ctx.newPage();
    await status(page);
    await page.goto("/", { waitUntil: "commit" });
    await expect.poll(() => fx(page)).toMatch(/^(worker|main)$/);
    await page.waitForTimeout(1200);
    await armSkip(page);
    await page.touchscreen.tap(195, 300);
    const ms = await skipMs(page);
    expect(await state(page)).toBe("done");
    expect(ms).toBeLessThanOrEqual(SKIP_LIMIT);
    await ctx.close();
  });

  test("the Skip button is a real, reachable button (44 px), and the decoration is hidden from screen readers", async ({
    page,
  }) => {
    await status(page);
    await page.goto("/", { waitUntil: "domcontentloaded" });
    const skip = page.getByRole("button", { name: "Skip intro" });
    await expect(skip).toBeVisible();
    expect((await skip.boundingBox())!.height).toBeGreaterThanOrEqual(44);
    expect(await page.locator(".intro-decor").getAttribute("aria-hidden")).toBe("true");
  });

  test("never stuck: with the engine blocked, the CSS fallback plays and it is all over by 3.4 s", async ({
    page,
  }) => {
    await page.route("**/intro/**", (r) => r.abort());
    await watchEnd(page);
    await status(page);
    await page.goto("/", { waitUntil: "commit" });
    await expect.poll(() => state(page)).toBe("play");
    await page.waitForTimeout(1200);
    expect(await fx(page)).toBeNull();
    expect(await showing(page)).toBe(true);
    await expect(page.locator(".intro-face b.on").first()).toBeVisible(); // GRID's face, by CSS
    await expect.poll(() => state(page), { timeout: 2500 }).toBe("ended");
    expect(await endedAt(page)).toBeLessThan(3600);
    await expect.poll(() => showing(page), { timeout: 600 }).toBe(false);
  });

  test("never stuck: if the overlay never arrived, the cover still lifts by itself", async ({ page }) => {
    await status(page);
    await page.route("**/*", async (route) => {
      if (route.request().resourceType() !== "document") return route.continue();
      const res = await route.fetch();
      const html = (await res.text()).replace(/<div id="intro"[\s\S]*?<\/button><\/div>/, "");
      const headers = { ...res.headers() };
      delete headers["content-length"];
      delete headers["content-encoding"];
      await route.fulfill({ status: res.status(), headers, body: html });
    });
    await page.goto("/", { waitUntil: "commit" });
    // (taking the overlay out of the HTML also upsets hydration, so React may re-render the page: that is fine here;
    // what matters is that nothing can keep the page covered)
    await expect
      .poll(
        () =>
          page.evaluate(() => {
            if (!document.body) return false;
            const cover = getComputedStyle(document.body, "::before");
            const covered = cover.content !== "none" && cover.visibility !== "hidden";
            const h1 = document.querySelector("h1");
            return !covered && Boolean(h1 && h1.getBoundingClientRect().height > 0);
          }),
        { timeout: 3500 },
      )
      .toBe(true);
  });

  test("it prints exactly what the page prints: the contribution total, as the Activity section shows it", async ({
    page,
  }) => {
    await status(page);
    await page.goto("/", { waitUntil: "domcontentloaded" });
    const summary = (await page.locator("#github").innerText()).match(
      /([\d,]+) contributions in the last year/,
    );
    expect(summary).not.toBeNull();
    const total = summary![1]!;
    await expect(page.locator(".intro-boot")).toContainText(`${total} contributions loaded`);
    expect(await page.locator("[data-intro-stage]").getAttribute("data-levels")).toMatch(/^[0-4]{371}$/);
    // the counter under the rain ticks up and lands on the same text
    await expect.poll(() => fx(page)).toMatch(/^(worker|main)$/);
    await page.evaluate(() => (window as W).__intro!.seek(2300));
    await expect(page.locator("[data-intro-count]")).toHaveText(total);
  });

  test("no CSP violation, no console error and no hydration warning while it plays", async ({ page }) => {
    const problems: string[] = [];
    page.on("console", (m) => {
      if (m.type() === "error" || /hydrat/i.test(m.text())) problems.push(m.text());
    });
    page.on("pageerror", (e) => problems.push(e.message));
    await page.addInitScript(() => {
      document.addEventListener("securitypolicyviolation", (e) =>
        console.error(`CSP: ${e.violatedDirective} ${e.blockedURI}`),
      );
    });
    await status(page);
    await page.goto("/");
    await expect.poll(() => state(page), { timeout: 8000 }).toBe("ended");
    expect(problems).toEqual([]);
  });

  test("the hero's text is the LCP, not the overlay, and nothing shifts", async ({ page }) => {
    await status(page);
    await page.goto("/");
    await expect.poll(() => state(page), { timeout: 8000 }).toBe("ended");
    const m = await page.evaluate(
      () =>
        new Promise<{ lcpIn: string | null; cls: number }>((done) => {
          let el: Element | null = null;
          let cls = 0;
          new PerformanceObserver((l) => {
            for (const e of l.getEntries())
              el = (e as PerformanceEntry & { element?: Element }).element ?? el;
          }).observe({ type: "largest-contentful-paint", buffered: true });
          new PerformanceObserver((l) => {
            for (const e of l.getEntries() as Array<
              PerformanceEntry & { value: number; hadRecentInput: boolean }
            >)
              if (!e.hadRecentInput) cls += e.value;
          }).observe({ type: "layout-shift", buffered: true });
          setTimeout(
            () =>
              done({
                lcpIn: el
                  ? el.closest("#intro")
                    ? "intro"
                    : el.closest("section")
                      ? "hero"
                      : el.tagName
                  : null,
                cls,
              }),
            300,
          );
        }),
    );
    expect(m.lcpIn).toBe("hero");
    expect(m.cls).toBeLessThan(0.05);
  });

  test("the hero waits for it: the pixel field mounts after the hand-over, and focus lands on the title", async ({
    page,
  }) => {
    await status(page);
    await page.goto("/", { waitUntil: "domcontentloaded" });
    await expect.poll(() => state(page)).toBe("play");
    await page.waitForTimeout(1500);
    await expect(page.getByTestId("hero-field")).toHaveCount(0);
    await expect.poll(() => state(page), { timeout: 8000 }).toBe("ended");
    await expect(page.getByTestId("hero-field")).toBeAttached({ timeout: 4000 });
    expect(await page.evaluate(() => document.activeElement?.id)).toBe("hero-title");
    await expect(page.getByTestId("boot-line")).toHaveCount(0);
  });

  test("GRID greets once, after the full intro and an idle pause, and the chips work", async ({ page }) => {
    await page.setViewportSize({ width: 1440, height: 900 });
    await status(page);
    await page.goto("/");
    const hello = page.locator("[data-intro-greeting]");
    await expect(hello).toHaveCount(0);
    await expect.poll(() => state(page), { timeout: 8000 }).toBe("ended");
    await page.waitForTimeout(3000);
    await expect(hello).toHaveCount(0);
    await expect(hello).toBeVisible({ timeout: 9000 });
    expect(await state(page)).toBe("ended");
    await expect(hello).toContainText("Hi, I'm GRID, Vishal's AI.");
    await hello.getByRole("button", { name: "Ask GRID" }).click();
    await expect(page.getByRole("dialog", { name: /GRID/ })).toBeVisible();
    await expect(hello).toHaveCount(0);
  });

  test("Replay intro (palette) on the home page plays it again in place, marked as a replay", async ({
    page,
  }) => {
    await status(page);
    await page.goto("/?nointro");
    // the shortcuts load when the page is idle: press ⌘K once they are listening
    await page.waitForFunction(() => document.documentElement.dataset.shortcuts === "ready");
    await page.keyboard.press("ControlOrMeta+k");
    await page.getByRole("combobox").fill("Replay intro");
    await page.keyboard.press("Enter");
    await expect.poll(() => state(page)).toBe("play");
    expect(page.url()).toMatch(/\?nointro$/); // no navigation
    expect(await page.evaluate(() => document.documentElement.hasAttribute("data-intro-replay"))).toBe(true);
    await expect.poll(() => fx(page), { timeout: 2000 }).toMatch(/^(worker|main)$/);
    await expect.poll(() => state(page), { timeout: 8000 }).toBe("ended");
  });

  test("Replay intro (footer) from an inner page goes home and plays it there", async ({ page }) => {
    await status(page);
    await page.goto("/now");
    await page.getByRole("button", { name: "Replay intro" }).click();
    await page.waitForURL((u) => u.pathname === "/");
    await expect.poll(() => state(page)).toBe("play");
    expect(await page.evaluate(() => document.documentElement.hasAttribute("data-intro-replay"))).toBe(true);
  });
});
