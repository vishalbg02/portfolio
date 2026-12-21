/* eslint-disable react-hooks/rules-of-hooks -- Playwright fixtures call `use()`; it is not a React hook */
import { test as base, expect } from "@playwright/test";

/**
 * Every e2e test starts as a visitor who has already seen the opening sequence this session (it plays once per
 * session; lib/intro/script.ts), so a test of something else is not waiting 3.8 s behind it or measuring the hero
 * mid-hand-over. The intro's own tests opt in with `test.use({ intro: true })`.
 * Activity opens on the skyline for a desktop mouse (ActivityPanel's VIEW_KEY); tests start on the flat calendar
 * unless they ask for the visitor's first view with `test.use({ activityView: null })`.
 */
export const test = base.extend<{ intro: boolean; activityView: "2d" | "3d" | null }>({
  intro: [false, { option: true }],
  activityView: ["2d", { option: true }],
  context: async ({ context, intro, activityView }, use) => {
    // the live sites a frame or "Try it live" may open are stubs here: no test loads the real Golden Verdict or tour
    // (a test's own page.route for them takes precedence)
    await context.route(/^https:\/\/(virtual-tour-opal\.vercel\.app|(www\.)?goldenverdict\.com)\//, (r) =>
      r.fulfill({
        contentType: "text/html",
        body: "<!doctype html><title>live site stub</title><p>stub</p>",
      }),
    );
    if (!intro)
      await context.addInitScript(() => {
        try {
          sessionStorage.setItem("intro:v2", "1");
          localStorage.setItem("intro:seen", String(Date.now()));
        } catch {
          /* storage blocked: the test still works, the intro just plays */
        }
      });
    if (activityView)
      await context.addInitScript((view) => {
        try {
          localStorage.setItem("activity:view", view);
        } catch {}
      }, activityView);
    await use(context);
  },
});

export { expect };

/**
 * Tests run against a server they did not start (E2E_BASE_URL). Playwright's own server blanks every key
 * (playwright.config.ts), so email, AI and Redis run offline there; a server started by hand reads .env.local and
 * would send real email, call the paid model and write to the real store. Tests that reach those services skip
 * themselves here: `test.skip(externalServer, OFFLINE_ONLY)`.
 */
export const externalServer = Boolean(process.env.E2E_BASE_URL);
export const OFFLINE_ONLY =
  "reaches a real service (email, AI or Redis) unless the test server is Playwright's own";
