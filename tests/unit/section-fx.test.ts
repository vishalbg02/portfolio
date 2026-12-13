import { describe, expect, it } from "vitest";
import { RADIUS, readCells, ring } from "@/components/fx/activity";
import { laneAt } from "@/components/fx/experience";
import { PUSH_REACH, pushFor } from "@/components/fx/pixel-canvas";
import { MAX_PULL, REACH, magnetOffset } from "@/components/fx/stack";
import { MAX_TILT, tiltFor } from "@/components/fx/work";
import { TrailField } from "@/lib/hero/trail";
import { LEAN_REACH, leanFor } from "@/lib/portrait/canvas";

const deg = (t: string) => t.match(/-?[\d.]+(?=deg)/g)!.map(Number);

describe("hero: the portrait leans toward the pointer", () => {
  it("at most 1 px, toward it, less with distance, nothing past the reach", () => {
    const [x, y] = leanFor(0, 0, 10, 0);
    expect(x).toBeGreaterThan(0.9);
    expect(x).toBeLessThanOrEqual(1);
    expect(y).toBe(0);
    expect(Math.hypot(...leanFor(0, 0, 60, 60))).toBeLessThan(Math.hypot(...leanFor(0, 0, 10, 10)));
    expect(leanFor(0, 0, LEAN_REACH, 0)).toEqual([0, 0]);
    expect(leanFor(5, 5, 5, 5)).toEqual([0, 0]);
  });
});

describe("work: the frame tilt", () => {
  it("never passes MAX_TILT, and the centre is flat", () => {
    for (const [x, y] of [
      [-0.5, -0.5],
      [0.5, 0.5],
      [0.5, -0.5],
    ])
      for (const d of deg(tiltFor(x!, y!))) expect(Math.abs(d)).toBeLessThanOrEqual(MAX_TILT);
    expect(deg(tiltFor(0, 0)).map(Math.abs)).toEqual([0, 0]);
    expect(tiltFor(0.5, 0)).toContain("perspective(1200px)");
  });
});

describe("experience: the nearest lane", () => {
  it("splits the gutter between the lanes, and is null well outside it", () => {
    expect(laneAt(100, 100, 60, 3)).toBe(0);
    expect(laneAt(135, 100, 60, 3)).toBe(1);
    expect(laneAt(159, 100, 60, 3)).toBe(2);
    expect(laneAt(80, 100, 60, 3)).toBe(0); // just left of it: still the first lane
    expect(laneAt(10, 100, 60, 3)).toBeNull();
    expect(laneAt(400, 100, 60, 3)).toBeNull();
  });
});

describe("stack: constellation nodes drift toward the pointer", () => {
  const node = { x: 100, y: 100 };
  it("pulls a near node toward the pointer, at most MAX_PULL, harder the nearer it is", () => {
    const near = magnetOffset(node, { x: 130, y: 100 });
    const far = magnetOffset(node, { x: 200, y: 100 });
    expect(near.x).toBeGreaterThan(far.x);
    expect(far.x).toBeGreaterThan(0);
    expect(near.y).toBe(0);
    expect(Math.hypot(near.x, near.y)).toBeLessThanOrEqual(MAX_PULL);
  });
  it("leaves a node alone when the pointer is out of reach, right on it, or gone", () => {
    expect(magnetOffset(node, { x: 100 + REACH, y: 100 })).toEqual({ x: 0, y: 0 });
    expect(magnetOffset(node, node)).toEqual({ x: 0, y: 0 });
    expect(magnetOffset(node, null)).toEqual({ x: 0, y: 0 });
  });
});

describe("activity: the ripple around the pointer", () => {
  // three cells in a row at level 0, 2, 4 (the calendar's path shape: M x+R y h… a… z)
  const cell = (x: number, y: number) =>
    `M${x + 2} ${y}h7a2 2 0 0 1 2 2v7a2 2 0 0 1 -2 2h-7a2 2 0 0 1 -2 -2v-7a2 2 0 0 1 2 -2z`;
  const cells = readCells([
    { level: 0, d: cell(30, 40) },
    { level: 2, d: cell(44, 40) },
    { level: 4, d: cell(58, 40) + cell(58, 54) },
  ])!;
  it("reads the cells back from the level paths: pitch, size, corner, origin and level", () => {
    expect(cells).toMatchObject({ pitch: 14, size: 11, r: 2, x0: 30, y0: 40 });
    expect(cells.level.get("44,40")).toBe(2);
    expect(cells.level.size).toBe(4);
  });
  it("covers only cells that exist within the Chebyshev radius, each with its ring, never more than 49", () => {
    const r = ring(cells, 0, 0);
    expect(r.map((c) => [c.x, c.y, c.ring])).toEqual([
      [30, 40, 0],
      [44, 40, 1],
      [58, 40, 2],
      [58, 54, 2],
    ]);
    expect((2 * RADIUS + 1) ** 2).toBe(49);
  });
});

describe("contact: squares pushed by the pointer", () => {
  it("move away from it, harder when closer, not at all past 60 px", () => {
    const [x, y] = pushFor(10, 0, 0, 0, 13);
    expect(x).toBeGreaterThan(0);
    expect(y).toBe(0);
    expect(Math.abs(pushFor(40, 0, 0, 0, 13)[0])).toBeLessThan(x);
    expect(pushFor(PUSH_REACH, 0, 0, 0, 13)).toEqual([0, 0]);
  });
});

describe("tap ripple", () => {
  it("a ripple can be kept small: it stays inside a 5 × 5 grid and is gone after RIPPLE_MS", () => {
    const f = new TrailField(5, 5);
    f.ripple(2.5, 2.5, 0, 3.5);
    f.step(16, 16);
    expect(f.intensityAt(2, 2)).toBeGreaterThan(0);
    f.step(300, 300);
    expect(f.intensityAt(0, 0)).toBeGreaterThan(0); // the ring has reached the corner
    f.step(400, 700);
    f.step(700, 1400);
    expect(f.idle).toBe(true);
  });
});
