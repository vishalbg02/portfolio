import { unlock } from "@/lib/achievements";
import { ARCADE_PROGRESS_EVENT } from "./events";
import { GAMES, GAME_IDS, type GameId } from "./games";

export const PROGRESS_KEY = "arcade:v1";
export const PACKET_LEVELS = 10;

export type GameRecord = { best: number; plays: number; last: number };
export type Progress = { games: Record<GameId, GameRecord>; packet: number[] };

const blank = (): GameRecord => ({ best: 0, plays: 0, last: 0 });
const whole = (v: unknown, max: number) =>
  typeof v === "number" && Number.isFinite(v) ? Math.max(0, Math.min(max, Math.floor(v))) : 0;

export function parseProgress(raw: string | null): Progress {
  const games = Object.fromEntries(GAME_IDS.map((id) => [id, blank()])) as Record<GameId, GameRecord>;
  let packet: number[] = [];
  try {
    const data = raw
      ? (JSON.parse(raw) as { games?: Record<string, Partial<GameRecord>>; packet?: unknown })
      : {};
    for (const id of GAME_IDS) {
      const r = data.games?.[id];
      if (r)
        games[id] = {
          best: whole(r.best, GAMES[id].maxScore),
          plays: whole(r.plays, 1e6),
          last: whole(r.last, GAMES[id].maxScore),
        };
    }
    if (Array.isArray(data.packet)) packet = data.packet.slice(0, PACKET_LEVELS).map((s) => whole(s, 3));
  } catch {
    packet = [];
  }
  return { games, packet };
}

const storage = () => {
  try {
    return typeof window === "undefined" ? null : window.localStorage;
  } catch {
    return null;
  }
};

export const progressSnapshot = () => storage()?.getItem(PROGRESS_KEY) ?? "";
export const readProgress = () => parseProgress(storage()?.getItem(PROGRESS_KEY) ?? null);

function save(p: Progress) {
  try {
    storage()?.setItem(PROGRESS_KEY, JSON.stringify(p));
  } catch {
    return;
  }
  window.dispatchEvent(new CustomEvent(ARCADE_PROGRESS_EVENT));
}

export function subscribeProgress(cb: () => void) {
  window.addEventListener(ARCADE_PROGRESS_EVENT, cb);
  window.addEventListener("storage", cb);
  return () => {
    window.removeEventListener(ARCADE_PROGRESS_EVENT, cb);
    window.removeEventListener("storage", cb);
  };
}

export type Outcome = { best: number; isBest: boolean; reachedPar: boolean };

export function applyResult(p: Progress, id: GameId, score: number): { next: Progress; outcome: Outcome } {
  const clean = whole(score, GAMES[id].maxScore);
  const prev = p.games[id];
  const isBest = clean > prev.best;
  const best = Math.max(prev.best, clean);
  const next = { ...p, games: { ...p.games, [id]: { best, plays: prev.plays + 1, last: clean } } };
  return { next, outcome: { best, isBest, reachedPar: id !== "packet" && clean >= GAMES[id].par } };
}

export function recordResult(id: GameId, score: number): Outcome {
  const { next, outcome } = applyResult(readProgress(), id, score);
  save(next);
  unlock("arcade");
  if (outcome.reachedPar) unlock("highscore");
  return outcome;
}

export function markPlayed(id: GameId) {
  const p = readProgress();
  if (p.games[id].plays > 0) return unlock("arcade");
  save({ ...p, games: { ...p.games, [id]: { ...p.games[id], plays: 1 } } });
  unlock("arcade");
}

export const packetStars = (p: Progress) => p.packet.reduce((a, b) => a + b, 0);
export const packetCleared = (p: Progress) => p.packet.filter((s) => s > 0).length;

export function recordLevel(level: number, stars: number): Progress {
  const p = readProgress();
  const packet = [...p.packet];
  while (packet.length < level) packet.push(0);
  packet[level - 1] = Math.max(packet[level - 1] ?? 0, whole(stars, 3));
  const total = packet.reduce((a, b) => a + b, 0);
  const games = {
    ...p.games,
    packet: {
      best: Math.max(p.games.packet.best, total),
      plays: Math.max(1, p.games.packet.plays),
      last: total,
    },
  };
  const next = { games, packet };
  save(next);
  unlock("arcade");
  if (packetCleared(next) >= PACKET_LEVELS) unlock("packet");
  return next;
}
