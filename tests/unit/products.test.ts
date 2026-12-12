// @vitest-environment node
import { describe, expect, it } from "vitest";
import { DONE, NEAR, PEERS, START, clampPt, describe as say, links, sees, BOUNDS } from "@/lib/work/lan-sim";
import { TRY_SIZES, tryFeatures } from "@/lib/work/try-live";
import { EMBEDS } from "@/lib/security/embeds";
import { IllustrationIdSchema } from "@/lib/content/scene-schema";
import { sceneFor } from "@/content/scenes";

describe("LanSymphony simulation", () => {
  it("starts with nobody in range, and every peer alone", () => {
    expect(links(START)).toEqual([]);
    expect(Object.values(sees(START)).every((s) => s.length === 0)).toBe(true);
    expect(say(START)).toMatch(/No peers in range/);
  });

  it("'Connect A and B' links exactly A and B; then 'Connect C and D' adds exactly C and D", () => {
    const ab = { ...START, B: NEAR.B! };
    expect(links(ab)).toEqual([["A", "B"]]);
    expect(sees(ab)).toEqual({ A: ["B"], B: ["A"], C: [], D: [] });
    expect(links({ ...ab, D: NEAR.D! })).toEqual([
      ["A", "B"],
      ["C", "D"],
    ]);
  });

  it("the final state (reduced motion) is both pairs, and says how they found each other", () => {
    expect(links(DONE)).toEqual([
      ["A", "B"],
      ["C", "D"],
    ]);
    expect(say(DONE)).toBe(
      "A and B and C and D found each other by UDP broadcast on port 9998. Same passphrase, same key, so their messages cross encrypted on TCP 9999 at once.",
    );
  });

  it("keeps a dragged peer on the canvas", () => {
    expect(clampPt({ x: -50, y: 9999 })).toEqual({ x: BOUNDS.minX, y: BOUNDS.maxY });
    expect(PEERS.every((p) => clampPt(START[p]).x === START[p].x)).toBe(true);
  });
});

describe("Try it live: the window", () => {
  const screen = { left: 0, top: 0, width: 1920, height: 1080 };
  const opener = { left: 100, top: 50, width: 1400, height: 900 };

  it("is a phone-sized pop-up by default, centred on the opener", () => {
    const f = tryFeatures("phone", opener, screen);
    expect(f).toBe(
      `popup,noopener,width=420,height=860,left=${100 + (1400 - 420) / 2},top=${50 + (900 - 860) / 2}`,
    );
  });

  it("is 1280 × 800 for Desktop, and never larger than the screen or off it", () => {
    expect(TRY_SIZES.desktop).toEqual({ width: 1280, height: 800 });
    const small = tryFeatures(
      "desktop",
      { left: 900, top: 0, width: 400, height: 700 },
      { ...screen, width: 1366, height: 768 },
    );
    expect(small).toBe("popup,noopener,width=1280,height=768,left=86,top=0");
  });
});

describe("live sites in frames", () => {
  it("the Virtual Tour may open pop-ups outside the sandbox (its VR tour), and nothing else is added", () => {
    const vt = EMBEDS.find((e) => e.origin === "https://virtual-tour-opal.vercel.app")!;
    expect(vt.sandbox.split(" ").sort()).toEqual(
      [
        "allow-pointer-lock",
        "allow-popups",
        "allow-popups-to-escape-sandbox",
        "allow-same-origin",
        "allow-scripts",
      ].sort(),
    );
  });

  it("LanSymphony's first beat is the interactive protocol; its phone card keeps the still picture", () => {
    expect(IllustrationIdSchema.options).toContain("ls-sim");
    const ls = sceneFor("lansymphony")!;
    expect(ls.beats[0]!.media).toEqual({ type: "illustration", id: "ls-sim" });
    expect(ls.hero).toEqual({ type: "illustration", id: "ls-discover" });
  });
});
