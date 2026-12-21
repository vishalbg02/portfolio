export const SQUASH_W = 360;
export const SQUASH_H = 520;
export const LANES = 5;
export const SPAWN_Y = 72;
export const PROD_Y = 468;
export const ROUND_MS = 45_000;
export const LIVES = 3;
export const COMBO_MS = 1500;
export const HIT_SLOP = 8;

export type BugKind = "bug" | "fast" | "armored" | "decoy";
export type Bug = { id: number; kind: BugKind; lane: number; y: number; hp: number; wiggle: number };
export type Mark = { x: number; y: number; age: number; kind: "squash" | "miss" | "escape" | "ship" };

export const KINDS: Record<BugKind, { speed: number; hp: number; points: number; r: number }> = {
  bug: { speed: 40, hp: 1, points: 10, r: 15 },
  fast: { speed: 76, hp: 1, points: 20, r: 13 },
  armored: { speed: 30, hp: 2, points: 30, r: 18 },
  decoy: { speed: 46, hp: 1, points: -25, r: 15 },
};

export type SquashState = {
  time: number;
  bugs: Bug[];
  nextId: number;
  spawnIn: number;
  score: number;
  combo: number;
  best: number;
  lastHitAt: number;
  lives: number;
  marks: Mark[];
  squashed: number;
  escaped: number;
  done: boolean;
  calm: boolean;
};

export type Rng = () => number;

export const laneX = (lane: number) => SQUASH_W / LANES / 2 + lane * (SQUASH_W / LANES);

export function newSquash(calm = false): SquashState {
  return {
    time: 0,
    bugs: [],
    nextId: 1,
    spawnIn: 600,
    score: 0,
    combo: 0,
    best: 0,
    lastHitAt: -Infinity,
    lives: LIVES,
    marks: [],
    squashed: 0,
    escaped: 0,
    done: false,
    calm,
  };
}

export const speedFactor = (s: Pick<SquashState, "time" | "calm">) =>
  (1 + s.time / 60_000) * (s.calm ? 0.7 : 1);

export const spawnEvery = (timeMs: number) => Math.max(430, 1100 - timeMs * 0.016);

export function pickKind(timeMs: number, roll: number): BugKind {
  if (timeMs > 5_000 && roll < 0.15) return "decoy";
  if (timeMs > 15_000 && roll < 0.32) return "armored";
  if (timeMs > 8_000 && roll < 0.5) return "fast";
  return "bug";
}

export const multiplier = (combo: number) => Math.min(4, 1 + Math.floor(Math.max(0, combo - 1) / 3));

function spawn(s: SquashState, rng: Rng): SquashState {
  const crowded = new Set(s.bugs.filter((b) => b.y < SPAWN_Y + 48).map((b) => b.lane));
  const open = Array.from({ length: LANES }, (_, i) => i).filter((l) => !crowded.has(l));
  if (open.length === 0) return { ...s, spawnIn: 120 };
  const lane = open[Math.min(open.length - 1, Math.floor(rng() * open.length))]!;
  const kind = pickKind(s.time, rng());
  const bug: Bug = { id: s.nextId, kind, lane, y: SPAWN_Y, hp: KINDS[kind].hp, wiggle: rng() * Math.PI * 2 };
  return { ...s, bugs: [...s.bugs, bug], nextId: s.nextId + 1, spawnIn: spawnEvery(s.time) };
}

export function stepSquash(s: SquashState, dtMs: number, rng: Rng = Math.random): SquashState {
  if (s.done) return s;
  let next: SquashState = { ...s, time: s.time + dtMs, spawnIn: s.spawnIn - dtMs };
  if (next.spawnIn <= 0) next = spawn(next, rng);
  const factor = speedFactor(next);
  const moved = next.bugs.map((b) => ({ ...b, y: b.y + (KINDS[b.kind].speed * factor * dtMs) / 1000 }));
  const landed = moved.filter((b) => b.y >= PROD_Y);
  const escapedBugs = landed.filter((b) => b.kind !== "decoy");
  const shippedFeatures = landed.length - escapedBugs.length;
  const lives = Math.max(0, next.lives - escapedBugs.length);
  const marks = [
    ...next.marks.map((m) => ({ ...m, age: m.age + dtMs })).filter((m) => m.age < 420),
    ...landed.map((b) => ({
      x: laneX(b.lane),
      y: PROD_Y,
      age: 0,
      kind: b.kind === "decoy" ? ("ship" as const) : ("escape" as const),
    })),
  ];
  return {
    ...next,
    bugs: moved.filter((b) => b.y < PROD_Y),
    lives,
    marks,
    escaped: next.escaped + escapedBugs.length,
    score: next.score + shippedFeatures * 5,
    combo: escapedBugs.length > 0 ? 0 : next.combo,
    done: lives === 0 || next.time >= ROUND_MS,
  };
}

function strike(s: SquashState, bug: Bug): SquashState {
  const x = laneX(bug.lane);
  if (bug.kind === "decoy")
    return {
      ...s,
      bugs: s.bugs.filter((b) => b.id !== bug.id),
      score: Math.max(0, s.score + KINDS.decoy.points),
      combo: 0,
      marks: [...s.marks, { x, y: bug.y, age: 0, kind: "miss" }],
    };
  if (bug.hp > 1) return { ...s, bugs: s.bugs.map((b) => (b.id === bug.id ? { ...b, hp: b.hp - 1 } : b)) };
  const combo = s.time - s.lastHitAt <= COMBO_MS ? s.combo + 1 : 1;
  return {
    ...s,
    bugs: s.bugs.filter((b) => b.id !== bug.id),
    score: s.score + KINDS[bug.kind].points * multiplier(combo),
    combo,
    best: Math.max(s.best, combo),
    lastHitAt: s.time,
    squashed: s.squashed + 1,
    marks: [...s.marks, { x, y: bug.y, age: 0, kind: "squash" }],
  };
}

export function bugAt(s: SquashState, x: number, y: number): Bug | null {
  let found: Bug | null = null;
  for (const b of s.bugs) {
    const r = KINDS[b.kind].r + HIT_SLOP;
    if (Math.hypot(laneX(b.lane) - x, b.y - y) <= r && (!found || b.y > found.y)) found = b;
  }
  return found;
}

export function hitAt(s: SquashState, x: number, y: number): SquashState {
  if (s.done) return s;
  const bug = bugAt(s, x, y);
  return bug ? strike(s, bug) : s;
}

export function hitLane(s: SquashState, lane: number): SquashState {
  if (s.done) return s;
  const bug = s.bugs.filter((b) => b.lane === lane).sort((a, b) => b.y - a.y)[0];
  return bug ? strike(s, bug) : s;
}
