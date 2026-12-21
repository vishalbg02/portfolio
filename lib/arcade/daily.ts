import { site } from "@/lib/site";
import { MAX_LINK, parOf, trapOf, type Level, type PacketNode } from "./packet";

export const DAILY_KEY = "daily:v1";
export const DAILY_EVENT = "app:daily";
export const FIRST_DAY = Date.UTC(2026, 11, 13);
const DAY_MS = 86_400_000;
const COLS = 7;
const ROWS = 5;
const KEEP = 60;

export const dayKey = (ms: number) => new Date(ms).toISOString().slice(0, 10);
export const dayNumber = (key: string) =>
  Math.max(1, Math.floor((Date.parse(`${key}T00:00:00Z`) - FIRST_DAY) / DAY_MS) + 1);
export const prevKey = (key: string) => dayKey(Date.parse(`${key}T00:00:00Z`) - DAY_MS);
export const msToNext = (ms: number) => DAY_MS - (ms % DAY_MS);

export function formatCountdown(ms: number): string {
  const total = Math.max(0, Math.floor(ms / 1000));
  const h = Math.floor(total / 3600);
  const m = Math.floor((total % 3600) / 60);
  const s = total % 60;
  return h > 0 ? `${h}h ${String(m).padStart(2, "0")}m` : `${m}m ${String(s).padStart(2, "0")}s`;
}

function seedOf(text: string): number {
  let h = 0x811c9dc5;
  for (let i = 0; i < text.length; i++) {
    h ^= text.charCodeAt(i);
    h = Math.imul(h, 0x01000193);
  }
  return h >>> 0;
}

function rngFrom(seed: number) {
  let a = seed;
  return () => {
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

function nearSegment(o: PacketNode, p: PacketNode, q: PacketNode): boolean {
  const dx = q.x - p.x;
  const dy = q.y - p.y;
  const t = Math.max(0, Math.min(1, ((o.x - p.x) * dx + (o.y - p.y) * dy) / (dx * dx + dy * dy)));
  return Math.hypot(p.x + t * dx - o.x, p.y + t * dy - o.y) < 0.3;
}

function candidate(rand: () => number, n: number): Level {
  const pick = (k: number) => Math.floor(rand() * k);
  const spots: Array<{ x: number; y: number }> = [{ x: 0, y: pick(ROWS) }];
  for (let x = 1; x < COLS - 1; x++) {
    const rows = new Set<number>([pick(ROWS)]);
    if (rand() < 0.6) rows.add(pick(ROWS));
    for (const y of [...rows].sort()) spots.push({ x, y });
  }
  spots.push({ x: COLS - 1, y: pick(ROWS) });
  const nodes: PacketNode[] = spots.map((s, i) => ({
    id: String.fromCharCode(65 + i),
    x: s.x,
    y: s.y,
    state: "ok",
  }));
  const src = nodes[0]!.id;
  const dst = nodes.at(-1)!.id;
  const inner = nodes.slice(1, -1);
  if (inner.length && rand() < 0.85) inner[pick(inner.length)]!.state = "unstable";
  const calm = inner.filter((x) => x.state === "ok");
  if (calm.length && rand() < 0.5) calm[pick(calm.length)]!.state = "down";
  const links: Array<[string, string]> = [];
  for (let i = 0; i < nodes.length; i++)
    for (let j = i + 1; j < nodes.length; j++) {
      const p = nodes[i]!;
      const q = nodes[j]!;
      const through = nodes.some((o) => o !== p && o !== q && nearSegment(o, p, q));
      if (!through && Math.hypot(p.x - q.x, p.y - q.y) <= MAX_LINK && rand() < 0.75) links.push([p.id, q.id]);
    }
  const level: Level = { n: 0, title: `Daily route #${n}`, tip: "", nodes, links, src, dst, budget: 0 };
  return level;
}

export function dailyLevel(key: string): Level {
  const n = dayNumber(key);
  const rand = rngFrom(seedOf(`packet-daily:${key}`));
  let fallback: Level | null = null;
  for (let attempt = 0; attempt < 200; attempt++) {
    const level = candidate(rand, n);
    const par = parOf(level);
    if (!Number.isFinite(par) || par < 3) continue;
    level.budget = par + 2;
    const tricky = trapOf(level) < par;
    level.tip = tricky
      ? "Today's network has a tempting shortcut through an unstable node (~). It drops out when you send."
      : "Find the shortest safe route from ● to ◎. Fewer cables earn more stars.";
    if (tricky) return level;
    fallback ??= level;
  }
  return fallback!;
}

export type DailyResult = { stars: number; cables: number; path: string[] };
export type DailyState = {
  last: string | null;
  streak: number;
  best: number;
  days: Record<string, DailyResult>;
};
export const EMPTY_DAILY: DailyState = { last: null, streak: 0, best: 0, days: {} };

const isResult = (v: unknown): v is DailyResult => {
  const r = v as DailyResult;
  return (
    !!r &&
    Number.isInteger(r.stars) &&
    r.stars >= 1 &&
    r.stars <= 3 &&
    Number.isInteger(r.cables) &&
    r.cables >= 0 &&
    Array.isArray(r.path) &&
    r.path.every((x) => typeof x === "string" && /^[A-Z]$/.test(x))
  );
};

export function parseDaily(raw: string | null): DailyState {
  if (!raw) return { ...EMPTY_DAILY, days: {} };
  try {
    const v = JSON.parse(raw) as Partial<DailyState>;
    const days: Record<string, DailyResult> = {};
    for (const [k, r] of Object.entries(v.days ?? {}))
      if (/^\d{4}-\d{2}-\d{2}$/.test(k) && isResult(r)) days[k] = r;
    const last = typeof v.last === "string" && /^\d{4}-\d{2}-\d{2}$/.test(v.last) ? v.last : null;
    const streak = Number.isInteger(v.streak) && v.streak! > 0 ? v.streak! : 0;
    const best = Number.isInteger(v.best) && v.best! > 0 ? Math.max(v.best!, streak) : streak;
    return { last, streak: last ? streak : 0, best, days };
  } catch {
    return { ...EMPTY_DAILY, days: {} };
  }
}

export function solveDaily(state: DailyState, key: string, result: DailyResult): DailyState {
  const had = state.days[key];
  const better =
    !had || result.stars > had.stars || (result.stars === had.stars && result.cables < had.cables);
  const days = { ...state.days, [key]: better ? result : had! };
  const kept = Object.keys(days).sort().slice(-KEEP);
  const trimmed = Object.fromEntries(kept.map((k) => [k, days[k]!]));
  if (state.last === key) return { ...state, days: trimmed };
  const streak = state.last === prevKey(key) ? state.streak + 1 : 1;
  return { last: key, streak, best: Math.max(state.best, streak), days: trimmed };
}

export const liveStreak = (state: DailyState, today: string) =>
  state.last === today || state.last === prevKey(today) ? state.streak : 0;

export function shareGrid(level: Level, path: readonly string[]): string {
  const rows: string[] = [];
  const ys = level.nodes.map((n) => n.y);
  for (let y = Math.min(...ys); y <= Math.max(...ys); y++) {
    let row = "";
    for (let x = 0; x < COLS; x++) {
      const node = level.nodes.find((n) => n.x === x && n.y === y);
      row += !node ? "⬛" : path.includes(node.id) ? "🟩" : "⬜";
    }
    rows.push(row);
  }
  return rows.join("\n");
}

export const dailyUrl = () => `${site.url}/daily`;

export function shareText(key: string, level: Level, r: DailyResult): string {
  const date = new Intl.DateTimeFormat("en-GB", { day: "numeric", month: "short", timeZone: "UTC" }).format(
    new Date(`${key}T00:00:00Z`),
  );
  return [
    `Packet Router daily #${dayNumber(key)} · ${date}`,
    `${"★".repeat(r.stars)}${"☆".repeat(3 - r.stars)} · ${r.cables} cables, par ${parOf(level)}`,
    shareGrid(level, r.path),
    dailyUrl(),
  ].join("\n");
}

const storage = () => {
  try {
    return typeof window === "undefined" ? null : window.localStorage;
  } catch {
    return null;
  }
};

export const dailySnapshot = () => storage()?.getItem(DAILY_KEY) ?? "";
export const readDaily = () => parseDaily(storage()?.getItem(DAILY_KEY) ?? null);

export function recordDaily(key: string, result: DailyResult): DailyState {
  const next = solveDaily(readDaily(), key, result);
  try {
    storage()?.setItem(DAILY_KEY, JSON.stringify(next));
  } catch {
    return next;
  }
  window.dispatchEvent(new CustomEvent(DAILY_EVENT));
  return next;
}

export function subscribeDaily(cb: () => void) {
  window.addEventListener(DAILY_EVENT, cb);
  window.addEventListener("storage", cb);
  return () => {
    window.removeEventListener(DAILY_EVENT, cb);
    window.removeEventListener("storage", cb);
  };
}
