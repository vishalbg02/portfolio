import { describe, expect, it } from "vitest";
import portrait from "@/generated/portrait.json";
import { decodeGrid } from "@/lib/portrait/grid";
import {
  ASSEMBLE_MS,
  FIELD_LIMITS,
  assign,
  makeField,
  portraitTargets,
  progressOf,
  setMode,
  settled,
  step,
} from "@/lib/hero/field";
import { BEATS } from "@/lib/intro/engine/timeline";
import { INTRO_TIMES } from "@/lib/intro/script";

const grid = decodeGrid(portrait.grids.s36);
const frame = { x: 900, y: 120, w: 360, h: 450 };

describe("hero particle field", () => {
  it("never exceeds its particle cap", () => {
    const f = makeField(1440, 900, 4, FIELD_LIMITS.desktop);
    expect(f.n).toBe(FIELD_LIMITS.desktop);
    const small = makeField(375, 700, 22, FIELD_LIMITS.phone);
    expect(small.n).toBeLessThanOrEqual(FIELD_LIMITS.phone);
  });

  it("has a target for every lit portrait square, inside the frame", () => {
    const { cell, targets } = portraitTargets(grid, frame);
    const lit = Array.from(grid.cells).filter((c) => c > 0).length;
    expect(targets).toHaveLength(lit);
    expect(cell).toBeCloseTo(10, 0);
    for (const t of targets) {
      expect(t.x).toBeGreaterThanOrEqual(frame.x);
      expect(t.x).toBeLessThan(frame.x + frame.w);
      expect(t.y).toBeGreaterThanOrEqual(frame.y);
      expect(t.y).toBeLessThan(frame.y + frame.h);
    }
  });

  it("assigns the portrait to the particles closest to the frame", () => {
    const f = makeField(1440, 900, 20, FIELD_LIMITS.desktop);
    const { cell, targets } = portraitTargets(grid, frame);
    assign(f, targets, cell, frame);
    expect(f.assigned).toBe(Math.min(targets.length, f.n));
    const used = Array.from(f.target).filter((t) => t >= 0);
    expect(new Set(used).size).toBe(used.length);
  });

  it("assembles within the assemble time and settles", () => {
    const f = makeField(1440, 900, 20, FIELD_LIMITS.desktop);
    const { cell, targets } = portraitTargets(grid, frame);
    assign(f, targets, cell, frame);
    setMode(f, "portrait", 0);
    expect(settled(f, ASSEMBLE_MS * 0.5)).toBe(false);
    expect(settled(f, ASSEMBLE_MS + 1)).toBe(true);
    for (let i = 0; i < f.n; i++) if (f.target[i]! >= 0) expect(progressOf(f, i, ASSEMBLE_MS + 1)).toBe(1);
    step(f, ASSEMBLE_MS + 1, { x: 0, y: 0, active: false }, 16);
    const i = Array.from(f.target).findIndex((t) => t >= 0);
    expect(Math.abs(f.x[i]! - f.tx[i]!)).toBeLessThan(1);
  });

  it("pushes particles away from the pointer and springs them home", () => {
    const f = makeField(400, 400, 20, 400);
    const i = 210;
    const p = { x: f.hx[i]! + 10, y: f.hy[i]!, active: true };
    for (let t = 0; t < 10; t++) step(f, t * 16, p, 16);
    expect(f.x[i]!).toBeLessThan(f.hx[i]!);
    for (let t = 0; t < 400; t++) step(f, t * 16, { x: 0, y: 0, active: false }, 16);
    expect(Math.abs(f.x[i]! - f.hx[i]!)).toBeLessThan(0.5);
  });
});

describe("intro length", () => {
  it("stays under four seconds on every screen", () => {
    expect(BEATS.wide.end).toBeLessThan(4000);
    expect(BEATS.phone.end).toBeLessThan(4000);
    expect(INTRO_TIMES.full.wide).toBeLessThan(4000);
    expect(INTRO_TIMES.full.phone).toBeLessThan(4000);
  });
});
