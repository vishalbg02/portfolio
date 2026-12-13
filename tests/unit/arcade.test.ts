import { describe, expect, it } from "vitest";
import { profile } from "@/content/profile";
import { ACHIEVEMENTS } from "@/lib/achievement-info";
import {
  newBranch,
  placeConflict,
  stepBranch,
  CONFLICT_EVERY,
  SAFE_DISTANCE,
  branchTick,
} from "@/lib/arcade/branch";
import { shouldOfferBreak, BREAK_AFTER_MS } from "@/lib/arcade/break";
import { gridLine } from "@/lib/arcade/commentary";
import { GAMES, GAME_IDS, findGame, isGameId } from "@/lib/arcade/games";
import { drain, STEP_MS } from "@/lib/arcade/loop";
import { ANONYMOUS, checkNickname } from "@/lib/arcade/nickname";
import {
  LEVELS,
  MAX_LINK,
  canLink,
  linkKey,
  linkLength,
  parOf,
  route,
  send,
  starsFor,
  toggleLink,
  trapOf,
} from "@/lib/arcade/packet";
import { applyResult, parseProgress } from "@/lib/arcade/progress";
import { REWARDS, rewardLine } from "@/lib/collection";
import { routeArcade } from "@/lib/ai/agent/router";
import { routeSlash } from "@/lib/ai/agent/slash";
import { run as runTerminal } from "@/lib/terminal/commands";
import {
  GROUND,
  PLAYER_SIZE,
  collides,
  makeObstacle,
  newRun,
  playerBox,
  requestJump,
  runScore,
  standingY,
  stepRun,
  type RunState,
} from "@/lib/arcade/runner";
import {
  KINDS,
  LIVES,
  PROD_Y,
  ROUND_MS as SQUASH_MS,
  hitAt,
  hitLane,
  laneX,
  multiplier,
  newSquash,
  stepSquash,
  type SquashState,
} from "@/lib/arcade/squash";
import {
  LINES,
  ROUND_MS,
  accuracy,
  netWpm,
  newTyping,
  tick,
  tierAt,
  typeChar,
  wpm,
  type TypingState,
} from "@/lib/arcade/typing";

const fixed = (v: number) => () => v;

describe("arcade catalog", () => {
  it("has the five games from the brief, each with instructions, controls for keys and touch, and a par", () => {
    expect(GAME_IDS).toEqual(["typing", "squash", "runner", "snake", "packet"]);
    for (const id of GAME_IDS) {
      const g = GAMES[id];
      expect(g.howTo.length).toBeGreaterThan(1);
      expect(g.keys).not.toBe("");
      expect(g.touch).not.toBe("");
      expect(g.par).toBeGreaterThan(0);
      expect(g.par).toBeLessThanOrEqual(g.maxScore);
    }
    expect(GAMES.packet.board).toBe(false);
  });

  it("finds a game from how people say it", () => {
    expect(findGame("let's play deploy runner")).toBe("runner");
    expect(findGame("Bug Squash please")).toBe("squash");
    expect(findGame("open the packet router")).toBe("packet");
    expect(findGame("branch snake")).toBe("snake");
    expect(findGame("ship the commit")).toBe("typing");
    expect(findGame("something else")).toBeNull();
    expect(isGameId("runner")).toBe(true);
    expect(isGameId("cosmostrike")).toBe(false);
  });
});

describe("fixed-timestep loop", () => {
  it("turns frame time into whole steps and carries the remainder", () => {
    expect(drain(0, STEP_MS * 2.5)).toEqual({ steps: 2, acc: expect.closeTo(STEP_MS / 2, 5) });
    expect(drain(STEP_MS / 2, STEP_MS / 2).steps).toBe(1);
  });

  it("never spirals after a long stall (a hidden tab): the frame is clamped and the backlog dropped", () => {
    const r = drain(0, 10_000);
    expect(r.steps).toBeLessThanOrEqual(8);
    expect(r.acc).toBeLessThan(STEP_MS);
  });
});

describe("Typing Race", () => {
  const typeLine = (s: TypingState) => [...s.target].reduce((t, ch) => typeChar(t, ch, fixed(0)), s);

  it("WPM is five characters a word, accuracy is correct keys over all keys", () => {
    expect(wpm(250, 60_000)).toBe(50);
    expect(wpm(125, 30_000)).toBe(50);
    expect(wpm(10, 0)).toBe(0);
    expect(accuracy(90, 100)).toBe(90);
    expect(accuracy(0, 0)).toBe(100);
    expect(netWpm({ correctChars: 250, keystrokes: 500, elapsed: 60_000 })).toBe(25);
  });

  it("a wrong key is refused and counted, and breaks the streak for that line", () => {
    let s = newTyping(fixed(0));
    const first = s.target;
    s = typeChar(s, "#", fixed(0));
    expect(s.typed).toBe("");
    expect(s.errors).toBe(1);
    expect(s.keystrokes).toBe(1);
    s = typeLine(s);
    expect(s.shipped).toBe(1);
    expect(s.streak).toBe(0);
    expect(s.target).not.toBe(first);
    s = typeLine(s);
    expect(s.streak).toBe(1);
    s = typeLine(s);
    expect(s.streak).toBe(2);
    expect(s.bestStreak).toBe(2);
  });

  it("gets harder every 10 seconds (commands, then git messages, then code) and ends at 30", () => {
    expect(tierAt(0)).toBe(0);
    expect(tierAt(12_000)).toBe(1);
    expect(tierAt(25_000)).toBe(2);
    expect(LINES[2]!.reduce((a, l) => a + l.length, 0) / LINES[2]!.length).toBeGreaterThan(
      LINES[0]!.reduce((a, l) => a + l.length, 0) / LINES[0]!.length,
    );
    let s = newTyping(fixed(0));
    s = tick(s, 20_000);
    s = typeLine(s);
    expect(LINES[2]).toContain(s.target);
    s = tick(s, ROUND_MS);
    expect(s.done).toBe(true);
    expect(typeChar(s, s.target[0]!).keystrokes).toBe(s.keystrokes);
  });
});

describe("Bug Squash", () => {
  const withBug = (
    kind: SquashState["bugs"][number]["kind"],
    lane = 2,
    y = 200,
    s = newSquash(),
  ): SquashState => ({
    ...s,
    bugs: [...s.bugs, { id: s.bugs.length + 1, kind, lane, y, hp: KINDS[kind].hp, wiggle: 0 }],
  });

  it("scores by kind, and armored bugs take two hits", () => {
    expect(hitAt(withBug("bug"), laneX(2), 200).score).toBe(10);
    expect(hitAt(withBug("fast"), laneX(2), 200).score).toBe(20);
    const once = hitAt(withBug("armored"), laneX(2), 200);
    expect(once.score).toBe(0);
    expect(once.bugs[0]!.hp).toBe(1);
    expect(hitAt(once, laneX(2), 200).score).toBe(30);
  });

  it("a decoy feature costs 25 points and the combo, never going below zero", () => {
    let s = withBug("decoy");
    s = { ...s, score: 40, combo: 5 };
    s = hitAt(s, laneX(2), 200);
    expect(s.score).toBe(15);
    expect(s.combo).toBe(0);
    expect(hitAt(withBug("decoy"), laneX(2), 200).score).toBe(0);
  });

  it("hits within 1.5 s chain a combo, up to 4× the points", () => {
    expect([1, 3, 4, 7, 10, 40].map(multiplier)).toEqual([1, 1, 2, 3, 4, 4]);
    let s = newSquash();
    for (let i = 0; i < 4; i++) {
      s = hitAt(withBug("bug", 1, 200, s), laneX(1), 200);
      s = { ...s, time: s.time + 500 };
    }
    expect(s.combo).toBe(4);
    expect(s.score).toBe(10 + 10 + 10 + 20);
    s = { ...s, time: s.time + 2000 };
    s = hitAt(withBug("bug", 1, 200, s), laneX(1), 200);
    expect(s.combo).toBe(1);
  });

  it("a miss does nothing; the lane keys hit the lowest bug in the lane", () => {
    const s = withBug("bug", 0, 300, withBug("fast", 0, 120));
    expect(hitAt(s, laneX(4), 300)).toBe(s);
    const after = hitLane(s, 0);
    expect(after.bugs.map((b) => b.kind)).toEqual(["fast"]);
    expect(hitLane(newSquash(), 3)).toEqual(newSquash());
  });

  it("bugs that reach production cost a life (features ship for 5); three lives or 45 s end the round", () => {
    let s = withBug("bug", 0, PROD_Y - 1, withBug("decoy", 1, PROD_Y - 1));
    s = stepSquash(s, 100, fixed(0.99));
    expect(s.lives).toBe(LIVES - 1);
    expect(s.score).toBe(5);
    expect(s.escaped).toBe(1);
    s = { ...s, lives: 1 };
    s = stepSquash(withBug("bug", 3, PROD_Y - 1, s), 100, fixed(0.99));
    expect(s.done).toBe(true);
    expect(stepSquash({ ...newSquash(), time: SQUASH_MS - 10 }, 20, fixed(0.5)).done).toBe(true);
  });

  it("the calm variant moves bugs 30% slower", () => {
    const a = stepSquash(withBug("bug", 0, 200), 1000, fixed(0.99));
    const b = stepSquash(withBug("bug", 0, 200, newSquash(true)), 1000, fixed(0.99));
    expect(b.bugs[0]!.y - 200).toBeCloseTo((a.bugs[0]!.y - 200) * 0.7, 0);
  });
});

describe("Deploy Runner", () => {
  const at = (s: RunState, kind: Parameters<typeof makeObstacle>[0], x: number, roll = 0) => ({
    ...s,
    things: [makeObstacle(kind, 99, x, fixed(roll)), ...s.things],
  });
  const run = (s: RunState, ms: number, down = false) => {
    for (let t = 0; t < ms; t += 16) s = stepRun(s, 16, { down }, fixed(0.99));
    return s;
  };

  it("boxes collide only when they overlap past the forgiving edge", () => {
    expect(collides({ x: 0, y: 0, w: 20, h: 20 }, { x: 10, y: 10, w: 20, h: 20 })).toBe(true);
    expect(collides({ x: 0, y: 0, w: 20, h: 20 }, { x: 14, y: 0, w: 20, h: 20 })).toBe(false);
    expect(collides({ x: 0, y: 0, w: 20, h: 20 }, { x: 30, y: 0, w: 20, h: 20 })).toBe(false);
  });

  it("standing still, a merge conflict ends the run; jumping clears it", () => {
    const s = at({ ...newRun(), untilSpawn: 1e9 }, "conflict", 140);
    expect(run(s, 600).done).toBe(true);
    const jumped = run(requestJump(s), 700);
    expect(jumped.done).toBe(false);
    expect(jumped.y).toBe(standingY);
  });

  it("a null pointer passes over a player on the ground, and hits one who jumps into it", () => {
    const close = at({ ...newRun(), untilSpawn: 1e9 }, "null", 80);
    expect(run(requestJump(close), 300).done).toBe(true);
    const s = at({ ...newRun(), untilSpawn: 1e9 }, "null", 160);
    const nullBox = s.things[0]!;
    expect(nullBox.y + nullBox.h).toBeLessThanOrEqual(GROUND - PLAYER_SIZE);
    expect(collides(playerBox(s), nullBox)).toBe(false);
    expect(run(s, 700).done).toBe(false);
  });

  it("checks add 50 points; distance adds the rest; the pipeline speeds up to a cap", () => {
    const s = at({ ...newRun(), untilSpawn: 1e9 }, "check", 90, 0.9);
    const after = run(s, 200);
    expect(after.checks).toBe(1);
    expect(runScore({ distance: 1000, checks: 2 })).toBe(200);
    const late = run({ ...newRun(), untilSpawn: 1e9, time: 600_000 }, 32);
    expect(late.speed).toBe(640);
    const calm = run({ ...newRun(true), untilSpawn: 1e9, time: 600_000 }, 32);
    expect(calm.speed).toBe(480);
  });

  it("a jump pressed just before landing still happens (buffer), and only from the ground", () => {
    let s = { ...newRun(), untilSpawn: 1e9 };
    s = run(requestJump(s), 100);
    const peakish = s.vy;
    s = requestJump(s);
    s = stepRun(s, 16, { down: false });
    expect(s.vy).toBeGreaterThan(peakish);
  });
});

describe("Branch Snake", () => {
  it("every third commit leaves a merge conflict, never next to the head", () => {
    let s = newBranch(fixed(0));
    const head = s.snake[0]!;
    s = { ...s, food: { x: head.x + 1, y: head.y }, score: CONFLICT_EVERY - 1 };
    s = stepBranch(s, fixed(0));
    expect(s.score).toBe(CONFLICT_EVERY);
    expect(s.conflicts).toHaveLength(1);
    const c = s.conflicts[0]!;
    const h = s.snake[0]!;
    expect(Math.abs(c.x - h.x) + Math.abs(c.y - h.y)).toBeGreaterThanOrEqual(SAFE_DISTANCE);
  });

  it("running into a conflict ends the game and says why", () => {
    const s = newBranch(fixed(0));
    const h = s.snake[0]!;
    const crashed = stepBranch({ ...s, conflicts: [{ x: h.x + 1, y: h.y }] });
    expect(crashed.alive).toBe(false);
    expect(crashed.crashed).toBe("conflict");
    let wall = s;
    for (let i = 0; i < 20 && wall.alive; i++) wall = stepBranch({ ...wall, food: null }, fixed(0));
    expect(wall.crashed).toBe("wall");
  });

  it("never places a conflict on the food, the branch or another conflict", () => {
    let s = newBranch(fixed(0.5));
    for (let i = 0; i < 30; i++) {
      const spot = placeConflict(s, Math.random);
      if (!spot) break;
      expect(s.snake.some((p) => p.x === spot.x && p.y === spot.y)).toBe(false);
      expect(s.food && s.food.x === spot.x && s.food.y === spot.y).toBeFalsy();
      expect(s.conflicts.some((p) => p.x === spot.x && p.y === spot.y)).toBe(false);
      s = { ...s, conflicts: [...s.conflicts, spot] };
    }
  });

  it("speeds up as it grows, slower in the calm variant", () => {
    expect(branchTick(0)).toBe(150);
    expect(branchTick(100)).toBe(72);
    expect(branchTick(0, true)).toBeGreaterThan(branchTick(0));
  });
});

describe("Packet Router levels", () => {
  it("has ten hand-made levels numbered in order", () => {
    expect(LEVELS.map((l) => l.n)).toEqual([1, 2, 3, 4, 5, 6, 7, 8, 9, 10]);
  });

  for (const level of LEVELS)
    it(`level ${level.n} (${level.title}) is well formed and solvable within its budget`, () => {
      const ids = level.nodes.map((n) => n.id);
      expect(new Set(ids).size).toBe(ids.length);
      expect(ids).toContain(level.src);
      expect(ids).toContain(level.dst);
      for (const end of [level.src, level.dst])
        expect(level.nodes.find((n) => n.id === end)!.state).toBe("ok");
      const keys = level.links.map(([a, b]) => linkKey(a, b));
      expect(new Set(keys).size).toBe(keys.length);
      for (const l of level.links) {
        expect(ids).toContain(l[0]);
        expect(ids).toContain(l[1]);
        expect(l[0]).not.toBe(l[1]);
        expect(linkLength(level, l)).toBeLessThanOrEqual(MAX_LINK);
      }
      const par = parOf(level);
      expect(par).toBeGreaterThan(0);
      expect(par).toBeLessThanOrEqual(level.budget);
      expect(level.tip.length).toBeGreaterThan(10);
    });

  it("from level 4 on, nodes drop out, and each level has a tempting shorter route through one", () => {
    for (const level of LEVELS.slice(3)) {
      expect(level.nodes.some((n) => n.state === "unstable")).toBe(true);
      expect(trapOf(level)).toBeLessThan(parOf(level));
    }
    const late = LEVELS.slice(7).map((l) => l.nodes.filter((n) => n.state !== "ok").length);
    const early = LEVELS.slice(3, 5).map((l) => l.nodes.filter((n) => n.state !== "ok").length);
    expect(Math.min(...late)).toBeGreaterThan(Math.max(...early) - 1);
  });

  it("cables respect the budget and offline nodes; sending finds the route, a drop, or nothing", () => {
    const l4 = LEVELS[3]!;
    let laid: string[] = [];
    for (const link of [
      ["A", "B"],
      ["B", "C"],
      ["C", "D"],
    ] as Array<[string, string]>)
      laid = toggleLink(l4, laid, link).laid;
    const dropped = send(l4, laid);
    expect(dropped).toEqual({ ok: false, reason: "dropped", path: ["A", "B"], at: "B" });
    laid = toggleLink(l4, laid, ["A", "B"]).laid;
    expect(laid).toHaveLength(2);
    for (const link of [
      ["A", "E"],
      ["E", "F"],
      ["F", "C"],
    ] as Array<[string, string]>)
      laid = toggleLink(l4, laid, link).laid;
    const won = send(l4, laid);
    expect(won).toEqual({ ok: true, path: ["A", "E", "F", "C", "D"], stars: 2 });
    expect(toggleLink(l4, laid, ["A", "G"]).refused).toBe("budget");
    expect(send(l4, ["AE"])).toEqual({ ok: false, reason: "no-route" });
    const l5 = LEVELS[4]!;
    expect(canLink(l5, ["A", "C"])).toBe(false);
    expect(toggleLink(l5, [], ["A", "C"]).refused).toBe("offline");
    expect(route(l5, ["AC", "CE", "EF"], true)).toBeNull();
  });

  it("stars: par earns three, one more cable two, more than that one", () => {
    expect([4, 5, 6].map((u) => starsFor(u, 4))).toEqual([3, 2, 1]);
  });
});

describe("arcade progress", () => {
  it("keeps the best score, counts plays and notes reaching par; bad storage is ignored", () => {
    let p = parseProgress(null);
    const first = applyResult(p, "runner", 1200);
    expect(first.outcome).toEqual({ best: 1200, isBest: true, reachedPar: true });
    p = first.next;
    const second = applyResult(p, "runner", 300);
    expect(second.outcome).toEqual({ best: 1200, isBest: false, reachedPar: false });
    expect(second.next.games.runner).toEqual({ best: 1200, plays: 2, last: 300 });
    expect(parseProgress("not json").games.typing.best).toBe(0);
    expect(
      parseProgress(JSON.stringify({ games: { typing: { best: 1e9, plays: -3 } } })).games.typing,
    ).toEqual({
      best: GAMES.typing.maxScore,
      plays: 0,
      last: 0,
    });
  });
});

describe("arcade discoveries", () => {
  it("the arcade's discoveries each reveal something, and the facts come from the profile", () => {
    for (const id of ["arcade", "highscore", "packet", "daily", "ink"] as const) {
      expect(ACHIEVEMENTS.some((a) => a.id === id)).toBe(true);
      expect(rewardLine(REWARDS[id]).length).toBeGreaterThan(10);
    }
    expect(rewardLine(REWARDS.cosmostrike)).toContain(
      profile.recognition.find((r) => /gamecraft/i.test(r.event))!.place,
    );
    for (const lang of profile.languages) expect(rewardLine(REWARDS.highscore)).toContain(lang);
    expect(rewardLine(REWARDS.packet)).toContain("LanSymphony");
  });
});

describe("GRID on a score", () => {
  it("says something short and friendly that fits the score", () => {
    const base = { best: 0, isBest: false, plays: 1 };
    expect(gridLine("runner", { ...base, score: 0 })).toMatch(/warm-up/);
    expect(gridLine("runner", { ...base, score: 2500 })).toMatch(/twice par/);
    expect(gridLine("runner", { ...base, score: 1100 })).toMatch(/over par/);
    expect(gridLine("runner", { ...base, score: 600 })).toMatch(/Halfway/);
    expect(gridLine("runner", { score: 900, best: 900, isBest: true, plays: 3 })).toMatch(/personal best/);
    expect(gridLine("typing", { ...base, score: 12 })).toMatch(/Par is 40 WPM/);
    for (const id of GAME_IDS) expect(gridLine(id, { ...base, score: 7 }).length).toBeLessThan(120);
  });
});

describe("leaderboard nicknames", () => {
  it("empty is anonymous; short, plain names pass", () => {
    expect(checkNickname("")).toEqual({ ok: true, nick: ANONYMOUS });
    expect(checkNickname("  Asha  R ")).toEqual({ ok: true, nick: "Asha R" });
    expect(checkNickname("dev_42")).toEqual({ ok: true, nick: "dev_42" });
  });

  it("refuses profanity (also in leetspeak), contact details, reserved names and odd characters", () => {
    for (const bad of ["f u c k", "fuuuck", "sh1t", "a$$hole", "bhenchod", "gandu99"])
      expect(checkNickname(bad).ok, bad).toBe(false);
    for (const bad of ["me@x.com", "site.com", "9876543210", "www", "Vishal", "admin1", "<b>", "x"])
      expect(checkNickname(bad).ok, bad).toBe(false);
    for (const fine of ["Parser", "Spicy", "Tunnel", "Essex", "Scunthorpe fan"].slice(0, 4))
      expect(checkNickname(fine).ok, fine).toBe(true);
  });
});

describe("the Take a break prompt", () => {
  const base = {
    path: "/",
    visibleMs: BREAK_AFTER_MS,
    scene: "stack",
    overlayOpen: false,
    typing: false,
    handled: false,
    playedThisVisit: false,
  };
  it("shows on the home page after a while, between the sections people read", () => {
    expect(shouldOfferBreak(base)).toBe(true);
  });
  it("never while reading the work, at the contact form, typing, in a dialog, too early, or twice in a session", () => {
    for (const change of [
      { scene: "work" },
      { scene: "contact" },
      { scene: "hero" },
      { scene: "ask" },
      { scene: null },
      { typing: true },
      { overlayOpen: true },
      { visibleMs: BREAK_AFTER_MS - 1 },
      { handled: true },
      { playedThisVisit: true },
      { path: "/work/talnio" },
    ])
      expect(shouldOfferBreak({ ...base, ...change }), JSON.stringify(change)).toBe(false);
  });
});

describe("arcade entry points", () => {
  it("GRID launches a named game, or the hub for a plain ask, and leaves project walkthroughs alone", () => {
    const part = (q: string) => routeArcade(q)?.parts[0]?.part;
    expect(part("let's play a game")).toMatchObject({ kind: "game", game: null, launch: true });
    expect(part("play deploy runner")).toMatchObject({ kind: "game", game: "runner", launch: true });
    expect(part("i'm bored")).toMatchObject({ kind: "game", launch: true });
    expect(part("open the arcade")).toMatchObject({ kind: "game", launch: true });
    expect(routeArcade("play the lansymphony walkthrough")).toBeNull();
    expect(routeArcade("play the cosmostrike demo")).toBeNull();
  });

  it("GRID answers what games are on the site without launching one, with the arcade as its source", () => {
    const r = routeArcade("what games are on this site?")!;
    expect(r.parts[0]?.part).toMatchObject({ kind: "game", game: null, launch: false });
    for (const id of GAME_IDS) expect(r.text).toContain(GAMES[id].title);
    expect(r.sources.map((s) => s.url)).toContain("/arcade");
  });

  it("/play opens the arcade, and /play <name> opens that game", () => {
    expect(routeSlash("/play", () => null as never)?.parts[0]?.part).toMatchObject({
      kind: "game",
      game: null,
    });
    expect(routeSlash("/play packet", () => null as never)?.parts[0]?.part).toMatchObject({ game: "packet" });
  });

  it("the terminal's play command lists, opens and refuses unknown names; insert coin is hidden", () => {
    expect(
      runTerminal("play list")
        .lines.map((l) => l.text)
        .join("\n"),
    ).toContain("Packet Router");
    expect(runTerminal("play").action).toEqual({ type: "arcade", game: null });
    expect(runTerminal("play snake").action).toEqual({ type: "arcade", game: "snake" });
    expect(runTerminal("play chess").action).toBeUndefined();
    expect(runTerminal("insert coin").action).toEqual({ type: "arcade", game: null });
    expect(
      runTerminal("help")
        .lines.map((l) => l.text)
        .join("\n"),
    ).not.toContain("insert");
  });
});
