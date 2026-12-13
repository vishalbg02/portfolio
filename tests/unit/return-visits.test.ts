import { describe, expect, it } from "vitest";
import { latestRelease, releases } from "@/content/changelog";
import { profile } from "@/content/profile";
import { ACHIEVEMENT_IDS, isShard } from "@/lib/achievements";
import { ACHIEVEMENTS, PLACE_LABELS } from "@/lib/achievement-info";
import { field, level } from "@/lib/ambient";
import {
  EMPTY_DAILY,
  FIRST_DAY,
  dailyLevel,
  dayKey,
  dayNumber,
  formatCountdown,
  liveStreak,
  msToNext,
  parseDaily,
  shareGrid,
  shareText,
  solveDaily,
} from "@/lib/arcade/daily";
import { canLink, linkKey, parOf, route, send, trapOf } from "@/lib/arcade/packet";
import { parseProgress } from "@/lib/arcade/progress";
import { routeArcade } from "@/lib/ai/agent/router";
import { routeSlash } from "@/lib/ai/agent/slash";
import { FINAL_REWARD, REWARDS, rewardLine, unlockedSkins } from "@/lib/collection";
import { CURSOR_SKINS, parseSkin } from "@/lib/cursor/skin";
import { MemoryInsightStore, publicGridStats, recordInsight } from "@/lib/grid/insights";
import { contrast, cssVars, hexToHsl, parseHex, scale } from "@/lib/labs/palette";
import { runRegex, segments } from "@/lib/labs/regex";
import { parsePrefs } from "@/lib/prefs";
import { sinceLast, sinceLine, type Pulse } from "@/lib/pulse";
import { summarize } from "@/lib/status/history";
import { run as runTerminal } from "@/lib/terminal/commands";
import { bestGame, rankFor } from "@/lib/visit-card";
import { ago, beginVisit, cameBackAnotherDay, parseVisit, rememberable } from "@/lib/visits";
import {
  normalizeCells,
  place,
  validPlacement,
  WALL_CELLS,
  WALL_COLORS,
  WALL_H,
  WALL_W,
} from "@/lib/wall/shared";

const DAY = 86_400_000;

describe("collection", () => {
  it("has 20 hidden items across five kinds of place, each with a hint and a reward", () => {
    expect(ACHIEVEMENTS).toHaveLength(20);
    for (const a of ACHIEVEMENTS) {
      expect(a.hint.length).toBeGreaterThan(5);
      expect(PLACE_LABELS[a.place]).toBeTruthy();
      expect(rewardLine(REWARDS[a.id]).length).toBeGreaterThan(10);
    }
    for (const place of Object.keys(PLACE_LABELS))
      expect(ACHIEVEMENTS.some((a) => a.place === place)).toBe(true);
  });

  it("unlocks cosmetic cursors as they are found, and the Orbit cursor only for the full set", () => {
    expect(unlockedSkins([])).toEqual([]);
    expect(unlockedSkins(["terminal"])).toEqual(["block"]);
    expect(unlockedSkins(["terminal", "dotfile", "omnibar"])).toEqual(["block", "hollow", "frame"]);
    expect(unlockedSkins(ACHIEVEMENT_IDS.slice(0, -1))).not.toContain(FINAL_REWARD.skin);
    expect(unlockedSkins(ACHIEVEMENT_IDS)).toContain(FINAL_REWARD.skin);
    for (const s of unlockedSkins(ACHIEVEMENT_IDS)) expect(CURSOR_SKINS).toContain(s);
    expect(parseSkin("orbit")).toBe("orbit");
    expect(parseSkin("rainbow")).toBe("classic");
  });

  it("knows the four section shards", () => {
    for (const id of ["shard-experience", "shard-stack", "shard-activity", "shard-now"])
      expect(isShard(id)).toBe(true);
    expect(isShard("shard-hero")).toBe(false);
  });

  it("states only what the profile says in its facts", () => {
    const award = (re: RegExp) => profile.recognition.find((r) => re.test(r.event))!;
    const cosmo = award(/gamecraft/i);
    const lan = award(/openbuild/i);
    const languages = `${profile.languages.slice(0, -1).join(", ")} and ${profile.languages.at(-1)}`;
    expect(rewardLine(REWARDS.highscore)).toBe(`He speaks ${languages}.`);
    expect(rewardLine(REWARDS.cosmostrike)).toBe(
      `He led the team behind CosmoStrike, which took ${cosmo.place} at ${cosmo.event} (${cosmo.date}).`,
    );
    expect(cosmo.detail).toMatch(/team lead/i);
    expect(rewardLine(REWARDS.packet)).toBe(
      `Packet Router is inspired by LanSymphony, which took ${lan.place} at ${lan.event} (${lan.date}, ${lan.detail!.split(", ").at(-1)}).`,
    );
  });
});

describe("daily route", () => {
  const today = "2026-12-20";

  it("is the same puzzle for the same day and a different one the next day", () => {
    expect(dailyLevel(today)).toEqual(dailyLevel(today));
    expect(dailyLevel(today)).not.toEqual(dailyLevel("2026-12-21"));
  });

  it("is always solvable within its cable budget, for a year of days", () => {
    for (let i = 0; i < 365; i++) {
      const key = dayKey(FIRST_DAY + i * DAY);
      const l = dailyLevel(key);
      const par = parOf(l);
      expect(Number.isFinite(par)).toBe(true);
      expect(par).toBeGreaterThanOrEqual(3);
      expect(l.budget).toBe(par + 2);
      const all = l.links.filter((x) => canLink(l, x)).map(([a, b]) => linkKey(a, b));
      const path = route(l, all, false)!;
      const used = path.slice(1).map((id, j) => linkKey(path[j]!, id));
      const r = send(l, used);
      expect(r.ok && r.stars).toBe(3);
      expect(new Set(l.nodes.map((n) => `${n.x},${n.y}`)).size).toBe(l.nodes.length);
      for (const [a, b] of l.links) {
        const p = l.nodes.find((n) => n.id === a)!;
        const q = l.nodes.find((n) => n.id === b)!;
        for (const o of l.nodes) {
          if (o === p || o === q) continue;
          const t = Math.max(
            0,
            Math.min(
              1,
              ((o.x - p.x) * (q.x - p.x) + (o.y - p.y) * (q.y - p.y)) / ((q.x - p.x) ** 2 + (q.y - p.y) ** 2),
            ),
          );
          expect(Math.hypot(p.x + t * (q.x - p.x) - o.x, p.y + t * (q.y - p.y) - o.y)).toBeGreaterThanOrEqual(
            0.3,
          );
        }
      }
    }
  }, 30_000);

  it("usually hides a tempting shortcut through an unstable node", () => {
    let tricky = 0;
    for (let i = 0; i < 60; i++) {
      const l = dailyLevel(dayKey(FIRST_DAY + i * DAY));
      if (trapOf(l) < parOf(l)) tricky++;
    }
    expect(tricky).toBeGreaterThan(40);
  });

  it("numbers days from the first one and counts down to midnight UTC", () => {
    expect(dayNumber(dayKey(FIRST_DAY))).toBe(1);
    expect(dayNumber("2026-12-24")).toBe(12);
    expect(dayNumber("2026-01-01")).toBe(1);
    expect(msToNext(FIRST_DAY + 3_600_000)).toBe(23 * 3_600_000);
    expect(formatCountdown(4 * 3_600_000 + 12 * 60_000)).toBe("4h 12m");
    expect(formatCountdown(95_000)).toBe("1m 35s");
  });

  it("keeps a streak for consecutive days, resets it after a gap, and never counts a day twice", () => {
    const r = { stars: 3, cables: 4, path: ["A", "B"] };
    let s = solveDaily(EMPTY_DAILY, "2026-12-20", r);
    expect(s.streak).toBe(1);
    s = solveDaily(s, "2026-12-20", { ...r, stars: 2 });
    expect(s.streak).toBe(1);
    expect(s.days["2026-12-20"]!.stars).toBe(3);
    s = solveDaily(s, "2026-12-21", r);
    expect(s.streak).toBe(2);
    expect(liveStreak(s, "2026-12-22")).toBe(2);
    expect(liveStreak(s, "2026-12-23")).toBe(0);
    s = solveDaily(s, "2026-12-24", r);
    expect(s.streak).toBe(1);
    expect(s.best).toBe(2);
  });

  it("ignores junk in storage", () => {
    expect(parseDaily("not json")).toEqual(EMPTY_DAILY);
    const p = parseDaily(
      JSON.stringify({ last: "x", streak: -3, days: { bad: 1, "2026-12-20": { stars: 9 } } }),
    );
    expect(p).toEqual(EMPTY_DAILY);
  });

  it("shares a spoiler-light grid, the score and a link, and nothing about the player", () => {
    const l = dailyLevel(today);
    const path = route(
      l,
      l.links.map(([a, b]) => linkKey(a, b)),
      false,
    )!;
    const text = shareText(today, l, { stars: 2, cables: 5, path });
    expect(text).toContain(`#${dayNumber(today)}`);
    expect(text).toContain("★★☆");
    expect(text).toMatch(/\/daily$/);
    expect(shareGrid(l, path).replace(/\n/g, "")).toMatch(/^[🟩⬜⬛]+$/u);
  });
});

describe("return visits", () => {
  it("counts visits and distinct days", () => {
    const t = Date.UTC(2026, 11, 20, 6);
    let s = beginVisit(null, t);
    expect(s).toMatchObject({ count: 1, days: 1 });
    s = beginVisit(s, t + 3_600_000);
    expect(s).toMatchObject({ count: 2, days: 1 });
    expect(cameBackAnotherDay(s)).toBe(false);
    s = beginVisit(s, t + 2 * DAY);
    expect(s).toMatchObject({ count: 3, days: 2 });
    expect(cameBackAnotherDay(s)).toBe(true);
  });

  it("only remembers content pages, and ignores junk", () => {
    expect(rememberable("/work/talnio")).toBe(true);
    expect(rememberable("/daily")).toBe(true);
    expect(rememberable("/")).toBe(false);
    expect(rememberable("/api/wall")).toBe(false);
    expect(parseVisit("{")).toBeNull();
    const v = parseVisit(
      JSON.stringify({ first: 1, last: 2, count: 3, days: 1, place: { path: "/evil", title: "x" } }),
    );
    expect(v?.place).toBeNull();
  });

  it("says how long ago in plain words", () => {
    const now = Date.UTC(2026, 11, 20, 12);
    expect(ago(now - 3 * DAY, now)).toBe("3 days ago");
    expect(ago(now - 21 * DAY, now)).toBe("3 weeks ago");
  });

  it("summarises what changed since the last visit, from real data only", () => {
    const pulse: Pulse = {
      contributions: [
        { date: "2026-12-18", count: 4 },
        { date: "2026-12-19", count: 2 },
        { date: "2026-12-20", count: 3 },
      ],
      source: "snapshot",
      posts: [{ slug: "a-post", title: "A post", date: "2026-12-20" }],
      releases: [{ version: "6.7", date: "2026-12-14", title: "x" }],
    };
    const since = sinceLast(pulse, Date.UTC(2026, 11, 18, 10));
    expect(since.contributions).toBe(5);
    expect(sinceLine(since)).toBe("5 GitHub contributions and 1 new Ship Log post");
    expect(sinceLine(sinceLast(pulse, Date.UTC(2026, 11, 21)))).toBeNull();
  });

  it("keeps the time-of-day and season touches on unless switched off", () => {
    expect(parsePrefs(null)).toMatchObject({ tint: "on", season: "on" });
    expect(parsePrefs(JSON.stringify({ tint: "off", season: "off" }))).toMatchObject({
      tint: "off",
      season: "off",
    });
  });
});

describe("changelog", () => {
  it("lists unique versions, newest first, with real dates", () => {
    expect(new Set(releases.map((r) => r.version)).size).toBe(releases.length);
    const dates = releases.map((r) => r.date);
    expect([...dates].sort().reverse()).toEqual(dates);
    for (const r of releases) expect(r.notes.length).toBeGreaterThan(0);
    expect(latestRelease).toBe(releases[0]);
  });
});

describe("pixel wall", () => {
  it("accepts only a position on the grid and one of the five colours", () => {
    expect(validPlacement({ x: 0, y: 0, c: 4 })).toBe(true);
    expect(validPlacement({ x: WALL_W, y: 0, c: 1 })).toBe(false);
    expect(validPlacement({ x: 0, y: WALL_H, c: 1 })).toBe(false);
    expect(validPlacement({ x: 0, y: 0, c: WALL_COLORS.length })).toBe(false);
    expect(validPlacement({ x: 1.5, y: 0, c: 1 })).toBe(false);
    expect(validPlacement({ x: 0, y: 0, c: 1, text: "hi" })).toBe(false);
  });

  it("keeps the canvas a fixed size whatever is stored", () => {
    expect(normalizeCells(null)).toHaveLength(WALL_CELLS);
    const junk = normalizeCells("9x" + "1".repeat(9999));
    expect(junk).toHaveLength(WALL_CELLS);
    expect(junk).toMatch(/^001+$/);
    const c = place(normalizeCells(""), { x: 2, y: 1, c: 5 });
    expect(c[WALL_W + 2]).toBe("5");
    expect(c).toHaveLength(WALL_CELLS);
  });
});

describe("labs", () => {
  it("finds every match and group, and reports a bad pattern", () => {
    const r = runRegex("(\\w+)@(\\w+)\\.com", "g", "ada@x.com, bob@y.com");
    expect(r.ok && r.matches.map((m) => m.groups)).toEqual([
      ["ada", "x"],
      ["bob", "y"],
    ]);
    expect(runRegex("(", "g", "x").ok).toBe(false);
    expect(runRegex("a", "gg", "a").ok).toBe(false);
    const empty = runRegex("x*", "g", "abc");
    expect(empty.ok && empty.matches.length).toBe(4);
    expect(segments("a-b", [{ index: 1, text: "-", groups: [] }])).toEqual([
      { text: "a", hit: false },
      { text: "-", hit: true },
      { text: "b", hit: false },
    ]);
  });

  it("builds a calm ten-step scale with honest contrast ratios", () => {
    expect(parseHex("4a5")).toBe("#44aa55");
    expect(parseHex("nope")).toBeNull();
    expect(contrast("#000000", "#ffffff")).toBe(21);
    const steps = scale("#00ff66");
    expect(steps).toHaveLength(10);
    for (const s of steps) expect(hexToHsl(s.hex).s).toBeLessThanOrEqual(56);
    expect(cssVars("My Brand!", steps)).toContain("--mybrand-500:");
  });

  it("drives ambient mode with a smooth field between 0 and 1", () => {
    for (let i = 0; i < 200; i++) {
      const v = field(i % 26, i % 15, i * 0.7);
      expect(v).toBeGreaterThanOrEqual(0);
      expect(v).toBeLessThanOrEqual(1);
      expect(level(v)).toBeGreaterThanOrEqual(0);
      expect(level(v)).toBeLessThanOrEqual(4);
    }
  });
});

describe("visit card", () => {
  it("ranks by how much was found and picks the best score relative to par", () => {
    expect(rankFor(0)).toBe("Visitor");
    expect(rankFor(12)).toBe("Pathfinder");
    expect(rankFor(ACHIEVEMENTS.length)).toBe("Full set");
    const p = parseProgress(null);
    expect(bestGame(p)).toBeNull();
    p.games.typing.best = 20;
    p.games.runner.best = 100000;
    expect(bestGame(p)?.id).toBe("runner");
  });
});

describe("entry points", () => {
  it("hides a dotfile in the terminal", () => {
    expect(runTerminal("ls").lines[0]!.text).not.toContain(".secret");
    expect(runTerminal("ls -a").lines[0]!.text).toContain(".secret");
    expect(runTerminal("cat .secret").found).toBe("dotfile");
    expect(runTerminal("daily").action).toEqual({ type: "navigate", href: "/daily" });
    expect(runTerminal("ambient").action).toEqual({ type: "ambient" });
  });

  it("lets GRID roll the credits, point to the daily route and say what's new", () => {
    expect(routeSlash("/credits", () => null as never)?.text).toMatch(/collection/);
    expect(routeArcade("is there a daily puzzle?")?.sources[0]?.url).toBe("/daily");
    expect(routeArcade("what's new on this site?")?.text).toContain(`v${latestRelease.version}`);
    expect(routeArcade("what's new with Vishal?")).toBeNull();
  });

  it("counts GRID answers per day from opted-in visitors and shows only project topics", async () => {
    const s = new MemoryInsightStore();
    await recordInsight({ q: "tell me about talnio", answered: true, projects: ["talnio"] }, s);
    await recordInsight({ q: "something odd", answered: false, projects: [] }, s);
    const day = new Date().toISOString().slice(0, 10);
    const stats = await publicGridStats(s, day);
    expect(stats.answeredToday).toBe(1);
    expect(stats.topics.map((t) => t.value)).toEqual(["talnio"]);
  });

  it("summarises uptime from the last 24 hours only", () => {
    const now = Date.UTC(2026, 11, 20);
    const u = summarize(
      [
        { t: now - 1000, up: true, ms: 100 },
        { t: now - 2000, up: false, ms: null },
        { t: now - 2 * DAY, up: false, ms: null },
      ],
      now,
    );
    expect(u).toEqual({ checks: 2, up: 1, avgMs: 100 });
  });
});

describe("collection descriptions", () => {
  it("describe every id, in the same order", async () => {
    const { ACHIEVEMENTS: info } = await import("@/lib/achievement-info");
    expect(info.map((a) => a.id)).toEqual([...ACHIEVEMENT_IDS]);
  });
});
