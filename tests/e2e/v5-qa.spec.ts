import AxeBuilder from "@axe-core/playwright";
import { type Page } from "@playwright/test";
import { expect, test } from "./fixtures";
import { gotoHydrated, ownClient } from "./helpers";

/**
 * V5 · Phase 5: the accessibility pass. axe (WCAG 2.2 AA rules) on every route on a phone and on a desktop, in the
 * pages' final state. Desktops from 768 to 1920 are also checked for sideways scroll and clean loads in v4-qa.spec.ts,
 * and phones and the tablet for 44 px tap targets in mobile-feel.spec.ts. The new V5 states (the intro with its skip
 * button, the revealed card, the cursor, the live embed with its chip, the LanSymphony simulation) have their own axe
 * checks next to their tests.
 */
const ROUTES = [
  "/",
  "/work",
  "/work/golden-verdict",
  "/work/talnio",
  "/work/lansymphony",
  "/work/virtual-tour",
  "/recruiter",
  "/resume",
  "/now",
  "/log",
  "/log/an-assistant-that-says-i-dont-know",
  "/privacy",
  "/this-page-does-not-exist",
];

const mockStatus = (page: Page) =>
  page.route("**/api/status", (r) => r.fulfill({ json: { checkedAt: "", statuses: {} } }));

test.beforeEach(async ({ context }) => ownClient(context));

for (const size of [
  { name: "phone", viewport: { width: 390, height: 844 }, isMobile: true },
  { name: "desktop", viewport: { width: 1440, height: 900 }, isMobile: false },
]) {
  test.describe(`@${size.name}`, () => {
    test.use({ viewport: size.viewport, isMobile: size.isMobile, hasTouch: size.isMobile });

    test("axe (WCAG 2.2 AA) finds nothing on any route", async ({ page }) => {
      test.setTimeout(120_000);
      // final states: a mid-fade line reads as low contrast
      await page.emulateMedia({ reducedMotion: "reduce" });
      await mockStatus(page);
      const found: string[] = [];
      for (const route of ROUTES) {
        await gotoHydrated(page, route);
        const r = await new AxeBuilder({ page })
          .withTags(["wcag2a", "wcag2aa", "wcag21a", "wcag21aa", "wcag22aa", "best-practice"])
          .analyze();
        found.push(
          ...r.violations.map(
            (v) =>
              `${route} ${v.id} (${v.impact}): ${v.nodes
                .map((n) => n.target.join(" "))
                .slice(0, 3)
                .join(" | ")}`,
          ),
        );
      }
      expect(found).toEqual([]);
    });
  });
}
