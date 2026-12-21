import { describe, expect, it } from "vitest";
import { matches, type WorkItem } from "@/components/work/WorkFilters";
import { profile } from "@/content/profile";
import { tiltFor } from "@/lib/cursor/tilt";
import { periodEnd } from "@/lib/content/period";
import { BOUNDS, DONE, START, flingVelocity, glide, nearestPeer } from "@/lib/work/lan-sim";

describe("period sorting", () => {
  it("reads the end of a period, so newest first is honest", () => {
    expect(periodEnd("Jan 2026 – May 2026")).toBeGreaterThan(periodEnd("Feb 2026"));
    expect(periodEnd("Nov 2026")).toBeGreaterThan(periodEnd("Jun 2026"));
    expect(periodEnd("Aug 2025")).toBeLessThan(periodEnd("Jan 2026 – May 2026"));
    expect(periodEnd(null)).toBe(0);
    expect(periodEnd("someday")).toBe(0);
  });

  it("has a readable period for every project on the page", () => {
    for (const p of [...profile.projects, ...profile.alsoBuilt])
      expect(periodEnd(p.period), p.slug).toBeGreaterThan(0);
  });
});

describe("work filters", () => {
  const items: WorkItem[] = [
    { key: "a", tier: "featured", tech: ["React", "Python"], search: "fire globe nasa react python", end: 3 },
    { key: "b", tier: "also", tech: ["Python"], search: "fraud hackathon python", end: 2 },
    { key: "c", tier: "also", tech: ["Streamlit"], search: "workspace streamlit", end: 1 },
  ];
  const f = { q: "", tier: "all" as const, tech: "", sort: "featured" as const };

  it("narrows by words (all of them), tier and technology", () => {
    expect([...matches(items, f)]).toEqual(["a", "b", "c"]);
    expect([...matches(items, { ...f, q: "python" })]).toEqual(["a", "b"]);
    expect([...matches(items, { ...f, q: "python fraud" })]).toEqual(["b"]);
    expect([...matches(items, { ...f, tier: "also" })]).toEqual(["b", "c"]);
    expect([...matches(items, { ...f, tech: "Python", tier: "featured" })]).toEqual(["a"]);
    expect(matches(items, { ...f, q: "cobol" }).size).toBe(0);
  });
});

describe("mockup tilt", () => {
  const box = { left: 100, top: 100, width: 200, height: 100 };
  it("is zero at the centre and clamps to the edges", () => {
    expect(tiltFor(200, 150, box)).toEqual({ nx: 0, ny: 0 });
    expect(tiltFor(300, 200, box)).toEqual({ nx: 1, ny: 1 });
    expect(tiltFor(-500, 0, box)).toEqual({ nx: -1, ny: -1 });
  });
});

describe("LanSymphony fling and packet", () => {
  it("a flung peer slows down, stays in bounds and comes to rest", () => {
    let p = { x: 480, y: 300 };
    let v = { x: 2, y: -1.5 };
    let steps = 0;
    for (let done = false; !done && steps < 2000; steps++) {
      const next = glide(p, v, 16);
      p = next.p;
      v = next.v;
      done = next.done;
      expect(p.x).toBeGreaterThanOrEqual(BOUNDS.minX);
      expect(p.x).toBeLessThanOrEqual(BOUNDS.maxX);
      expect(p.y).toBeGreaterThanOrEqual(BOUNDS.minY);
      expect(p.y).toBeLessThanOrEqual(BOUNDS.maxY);
    }
    expect(steps).toBeLessThan(2000);
  });

  it("flings only a fresh, fast release: a stop before letting go is a plain drop", () => {
    const a = { p: { x: 100, y: 200 }, t: 1000 };
    const b = { p: { x: 140, y: 190 }, t: 1016 };
    expect(flingVelocity(a, b, 1020)).toEqual({ x: 2.5, y: -0.625 });
    expect(flingVelocity(a, b, 1200)).toBeNull();
    expect(flingVelocity(a, { p: { x: 101, y: 200 }, t: 1016 }, 1020)).toBeNull();
    expect(flingVelocity(null, b, 1020)).toBeNull();
    expect(flingVelocity(b, b, 1020)).toBeNull();
  });

  it("bounces off a wall instead of sticking to it", () => {
    const next = glide({ x: BOUNDS.maxX - 1, y: 300 }, { x: 1, y: 0 }, 16);
    expect(next.p.x).toBe(BOUNDS.maxX);
    expect(next.v.x).toBeLessThan(0);
  });

  it("sends a click's packet from the nearest peer", () => {
    expect(nearestPeer(START, { x: 140, y: 180 })).toBe("A");
    expect(nearestPeer(START, { x: 820, y: 460 })).toBe("D");
    expect(nearestPeer(DONE, { x: 350, y: 180 })).toBe("B");
  });
});
