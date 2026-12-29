import { describe, expect, it } from "vitest";
import { profile } from "@/content/profile";
import { nodeSub } from "@/components/sections/StackConstellation";
import { drawProgress, nearestIndex } from "@/lib/content/history-draw";
import { canvasHeight, nodeSize, overlaps, settle, skillSize, type Body } from "@/lib/stack/constellation";
import { buildStackGroups, buildUseNodes, namesSkill } from "@/lib/stack/usage";

const items = buildStackGroups().flatMap((g) => g.items);
const nodes = buildUseNodes();
const bodies: Body[] = [
  ...nodes.map((n) => ({
    id: n.id,
    heavy: true,
    links: [],
    ...nodeSize(n.name, nodeSub(n, items.filter((i) => i.used.includes(n.id)).length)),
  })),
  ...items.map((i) => ({ id: i.name, heavy: false, links: i.used, ...skillSize(i.name) })),
];

describe("stack constellation layout", () => {
  for (const width of [960, 1000, 1040, 1100, 1168]) {
    it(`places every skill and place inside a ${width} px canvas with no two labels overlapping`, () => {
      const height = canvasHeight(width);
      const at = settle(bodies, width, height);
      expect(Object.keys(at)).toHaveLength(bodies.length);
      expect(overlaps(bodies, at)).toBe(0);
      for (const b of bodies) {
        const p = at[b.id]!;
        expect(p.x - b.w / 2).toBeGreaterThanOrEqual(0);
        expect(p.x + b.w / 2).toBeLessThanOrEqual(width);
        expect(p.y - b.h / 2).toBeGreaterThanOrEqual(0);
        expect(p.y + b.h / 2).toBeLessThanOrEqual(height);
      }
    });
  }

  it("is the same picture every time (no randomness, so no layout shift between visits)", () => {
    expect(settle(bodies, 1100, canvasHeight(1100))).toEqual(settle(bodies, 1100, canvasHeight(1100)));
  });

  it("keeps the canvas between 580 and 700 px tall", () => {
    expect(canvasHeight(400)).toBe(580);
    expect(canvasHeight(1100)).toBe(638);
    expect(canvasHeight(3000)).toBe(700);
  });
});

describe("stack evidence", () => {
  it("quotes only lines that are in profile.ts and name the skill as a whole word", () => {
    const lines = [
      ...profile.projects.flatMap((p) => p.highlights),
      ...profile.experience.flatMap((e) => e.points),
    ];
    const quoted = items.flatMap((i) =>
      Object.entries(i.evidence).map(([id, text]) => ({ skill: i.name, id, text })),
    );
    expect(quoted.length).toBeGreaterThan(5);
    for (const q of quoted) {
      expect(lines).toContain(q.text);
      expect(namesSkill(q.text, q.skill)).toBe(true);
      expect(items.find((i) => i.name === q.skill)!.used).toContain(q.id);
    }
  });

  it("matches whole words: Java is not JavaScript, C is not C++", () => {
    expect(namesSkill("Java Spring Boot services", "Java")).toBe(true);
    expect(namesSkill("JavaScript and CSS", "Java")).toBe(false);
    expect(namesSkill("written in C++", "C")).toBe(false);
    expect(namesSkill("a Node.js API", "Node.js")).toBe(true);
  });
});

describe("experience graph drawing", () => {
  it("draws nothing before the graph reaches the draw line, all of it once its end passes the line", () => {
    expect(drawProgress(900, 1000, 900)).toBe(0);
    expect(drawProgress(765 - 500, 1000, 900)).toBeCloseTo(0.5);
    expect(drawProgress(-400, 1000, 900)).toBe(1);
    expect(drawProgress(100, 0, 900)).toBe(1);
  });
  it("finds the commit nearest the pointer", () => {
    expect(nearestIndex([100, 200, 300], 240)).toBe(1);
    expect(nearestIndex([100, 200, 300], 1000)).toBe(2);
    expect(nearestIndex([], 50)).toBe(-1);
  });
});
