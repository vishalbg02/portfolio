import { describe, expect, it } from "vitest";
import { PUSH_DONE, PUSH_RESULT, byteSize, objectCount, pushLines } from "@/lib/contact/push";

describe("the contact git push", () => {
  const msg = { name: "Asha Rao", email: "asha@example.com", org: "", message: "Hi Vishal, let's talk." };

  it("counts the fields actually filled in and the real size of the message", () => {
    expect(objectCount(msg)).toBe(3);
    expect(objectCount({ ...msg, org: "Acme" })).toBe(4);
    expect(byteSize(msg)).toBe(new TextEncoder().encode(JSON.stringify(msg)).length);
    expect(byteSize({ ...msg, message: "é" })).toBeGreaterThan(byteSize({ ...msg, message: "e" }));
  });

  it("says what it does before the server answers, and only claims delivery in the result", () => {
    const lines = pushLines(msg).map((l) => l.text);
    expect(lines[0]).toBe("$ git push origin message");
    expect(lines[1]).toBe("Enumerating objects: 3, done.");
    expect(lines[2]).toBe(`Writing objects: 100% (3/3), ${byteSize(msg)} bytes, done.`);
    expect(lines.join(" ")).not.toContain("deployed");
    expect(PUSH_RESULT.at(-1)).toEqual({ text: PUSH_DONE, tone: "accent" });
    expect(PUSH_DONE).toBe("✓ deployed");
  });
});

describe("the hidden Ink theme", () => {
  it("holding the logo switches to Ink, and from Ink back to Night", async () => {
    const { nextInkTheme } = await import("@/lib/delight");
    expect(nextInkTheme("dark")).toBe("ink");
    expect(nextInkTheme("day")).toBe("ink");
    expect(nextInkTheme("ink")).toBe("dark");
  });
});

describe("the Now section", () => {
  it("shows building, learning and looking for from the content file", async () => {
    const { NOW_ROWS } = await import("@/components/sections/NowSection");
    const { now } = await import("@/content/now");
    expect(NOW_ROWS.map((r) => r.key)).toEqual(["building", "learning", "lookingFor"]);
    for (const r of NOW_ROWS) expect(typeof now[r.key]).toBe("string");
    expect(now.building).not.toMatch(/version 4/);
  });
});
