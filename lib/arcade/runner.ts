export const RUN_W = 640;
export const RUN_H = 220;
export const GROUND = 184;
export const PLAYER_X = 72;
export const PLAYER_SIZE = 26;
export const JUMP_V = 640;
export const GRAVITY = 2100;
export const FAST_FALL = 2.6;
export const COYOTE_MS = 80;
export const BUFFER_MS = 110;
export const SLACK = 4;
export const CHECK_POINTS = 50;

export type ObstacleKind = "conflict" | "test" | "null" | "check";
export type Obstacle = { id: number; kind: ObstacleKind; x: number; y: number; w: number; h: number };
export type Box = { x: number; y: number; w: number; h: number };

export type RunState = {
  time: number;
  speed: number;
  distance: number;
  y: number;
  vy: number;
  onGround: boolean;
  coyote: number;
  buffer: number;
  things: Obstacle[];
  nextId: number;
  untilSpawn: number;
  checks: number;
  hitBy: ObstacleKind | null;
  done: boolean;
  calm: boolean;
};

export type Rng = () => number;

export const SPEED = {
  normal: { start: 280, ramp: 7, max: 640 },
  calm: { start: 230, ramp: 4, max: 480 },
};

export const standingY = GROUND - PLAYER_SIZE;

export function newRun(calm = false): RunState {
  return {
    time: 0,
    speed: (calm ? SPEED.calm : SPEED.normal).start,
    distance: 0,
    y: standingY,
    vy: 0,
    onGround: true,
    coyote: 0,
    buffer: 0,
    things: [],
    nextId: 1,
    untilSpawn: 520,
    checks: 0,
    hitBy: null,
    done: false,
    calm,
  };
}

export const playerBox = (s: Pick<RunState, "y">): Box => ({
  x: PLAYER_X,
  y: s.y,
  w: PLAYER_SIZE,
  h: PLAYER_SIZE,
});

export const collides = (a: Box, b: Box, slack = SLACK) =>
  a.x + slack < b.x + b.w - slack &&
  a.x + a.w - slack > b.x + slack &&
  a.y + slack < b.y + b.h - slack &&
  a.y + a.h - slack > b.y + slack;

export const runScore = (s: Pick<RunState, "distance" | "checks">) =>
  Math.floor(s.distance / 10) + s.checks * CHECK_POINTS;

export const requestJump = (s: RunState): RunState => (s.done ? s : { ...s, buffer: BUFFER_MS });

export function makeObstacle(kind: ObstacleKind, id: number, x: number, rng: Rng): Obstacle {
  switch (kind) {
    case "conflict": {
      const h = 30 + Math.floor(rng() * 12);
      return { id, kind, x, y: GROUND - h, w: 26 + Math.floor(rng() * 10), h };
    }
    case "test":
      return { id, kind, x, y: GROUND - 24, w: 22, h: 24 };
    case "null":
      return { id, kind, x, y: GROUND - PLAYER_SIZE - 26, w: 40, h: 18 };
    case "check": {
      const high = rng() < 0.5;
      return { id, kind, x, y: high ? GROUND - 104 : GROUND - 30, w: 20, h: 20 };
    }
  }
}

export function pickObstacle(timeMs: number, roll: number): ObstacleKind {
  if (timeMs > 9_000 && roll < 0.22) return "null";
  if (roll < 0.36) return "test";
  if (roll < 0.5 && timeMs > 2_000) return "check";
  return "conflict";
}

export const gapFor = (speed: number, roll: number) => speed * (0.78 + roll * 0.6) + 140;

function spawn(s: RunState, rng: Rng): RunState {
  const kind = pickObstacle(s.time, rng());
  const thing = makeObstacle(kind, s.nextId, RUN_W + 10, rng);
  const extra = kind === "null" ? s.speed * 0.25 : 0;
  return {
    ...s,
    things: [...s.things, thing],
    nextId: s.nextId + 1,
    untilSpawn: gapFor(s.speed, rng()) + extra,
  };
}

export function stepRun(
  s: RunState,
  dtMs: number,
  input: { down: boolean },
  rng: Rng = Math.random,
): RunState {
  if (s.done) return s;
  const dt = dtMs / 1000;
  const tune = s.calm ? SPEED.calm : SPEED.normal;
  const speed = Math.min(tune.max, tune.start + tune.ramp * (s.time / 1000));
  const travel = speed * dt;
  let next: RunState = {
    ...s,
    time: s.time + dtMs,
    speed,
    distance: s.distance + travel,
    untilSpawn: s.untilSpawn - travel,
  };

  const canJump = next.onGround || next.coyote > 0;
  let vy = next.vy;
  let onGround = next.onGround;
  let coyote = onGround ? COYOTE_MS : Math.max(0, next.coyote - dtMs);
  let buffer = Math.max(0, next.buffer - dtMs);
  if (next.buffer > 0 && canJump) {
    vy = -JUMP_V;
    onGround = false;
    coyote = 0;
    buffer = 0;
  }
  const gravity = GRAVITY * (input.down && !onGround ? FAST_FALL : 1);
  vy += gravity * dt;
  let y = next.y + vy * dt;
  if (y >= standingY) {
    y = standingY;
    vy = 0;
    onGround = true;
  }
  next = { ...next, y, vy, onGround, coyote, buffer };

  if (next.untilSpawn <= 0) next = spawn(next, rng);
  const moved = next.things.map((t) => ({ ...t, x: t.x - travel })).filter((t) => t.x + t.w > -20);
  const me = playerBox(next);
  let checks = next.checks;
  let hitBy: ObstacleKind | null = null;
  const kept: Obstacle[] = [];
  for (const t of moved) {
    if (!collides(me, t)) kept.push(t);
    else if (t.kind === "check") checks++;
    else hitBy = t.kind;
  }
  return { ...next, things: kept, checks, hitBy, done: hitBy !== null };
}
