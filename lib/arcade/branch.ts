import {
  newGame,
  placeFood,
  same,
  step,
  type Dir,
  type Point,
  type Rng,
  type SnakeState,
} from "@/lib/games/snake";

export const BRANCH_COLS = 16;
export const BRANCH_ROWS = 16;
export const CONFLICT_EVERY = 3;
export const SAFE_DISTANCE = 3;

export type BranchState = SnakeState & { conflicts: Point[]; crashed: "wall" | "self" | "conflict" | null };

const VECTORS: Record<Dir, Point> = {
  up: { x: 0, y: -1 },
  down: { x: 0, y: 1 },
  left: { x: -1, y: 0 },
  right: { x: 1, y: 0 },
};

export function newBranch(rng: Rng = Math.random): BranchState {
  return { ...newGame(BRANCH_COLS, BRANCH_ROWS, rng), conflicts: [], crashed: null };
}

export function nextHead(s: SnakeState): Point {
  const dir = s.queue[0] ?? s.dir;
  const head = s.snake[0]!;
  return { x: head.x + VECTORS[dir].x, y: head.y + VECTORS[dir].y };
}

const manhattan = (a: Point, b: Point) => Math.abs(a.x - b.x) + Math.abs(a.y - b.y);

export function placeConflict(s: BranchState, rng: Rng): Point | null {
  const head = s.snake[0]!;
  const ahead = nextHead(s);
  const free: Point[] = [];
  for (let y = 0; y < s.rows; y++)
    for (let x = 0; x < s.cols; x++) {
      const p = { x, y };
      if (s.snake.some((q) => same(q, p)) || s.conflicts.some((q) => same(q, p))) continue;
      if (s.food && same(s.food, p)) continue;
      if (manhattan(p, head) < SAFE_DISTANCE || manhattan(p, ahead) < SAFE_DISTANCE) continue;
      free.push(p);
    }
  if (free.length === 0) return null;
  return free[Math.min(free.length - 1, Math.floor(rng() * free.length))]!;
}

export function stepBranch(s: BranchState, rng: Rng = Math.random): BranchState {
  if (!s.alive) return s;
  const ahead = nextHead(s);
  if (s.conflicts.some((c) => same(c, ahead)))
    return { ...s, dir: s.queue[0] ?? s.dir, queue: s.queue.slice(1), alive: false, crashed: "conflict" };
  const moved = step(s, rng);
  if (!moved.alive && !moved.won) {
    const wall = ahead.x < 0 || ahead.y < 0 || ahead.x >= s.cols || ahead.y >= s.rows;
    return { ...s, ...moved, conflicts: s.conflicts, crashed: wall ? "wall" : "self" };
  }
  let next: BranchState = { ...moved, conflicts: s.conflicts, crashed: null };
  if (next.food && next.conflicts.some((c) => same(c, next.food!)))
    next = { ...next, food: placeFood([...next.snake, ...next.conflicts], next.cols, next.rows, rng) };
  if (moved.score > s.score && moved.score % CONFLICT_EVERY === 0) {
    const spot = placeConflict(next, rng);
    if (spot) next = { ...next, conflicts: [...next.conflicts, spot] };
  }
  return next;
}

export const branchTick = (score: number, calm = false) =>
  calm ? Math.max(115, 190 - score * 3) : Math.max(72, 150 - score * 4);
