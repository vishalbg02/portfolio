import "server-only";
import { randomUUID } from "node:crypto";
import { Redis } from "@upstash/redis";
import { features } from "@/lib/env";
import { BOARD_SIZE, type BoardEntry } from "./board-shared";
import type { GameId } from "./games";

export const BOARD_KEEP = 100;
export const BOARD_TTL_SEC = 180 * 86_400;
const key = (game: GameId) => `vishalbg:arcade:${game}`;
const SEP = "\u0000";

export interface BoardStore {
  add(game: GameId, nick: string, score: number): Promise<void>;
  top(game: GameId, n: number): Promise<BoardEntry[]>;
}

const decode = (member: string): string => member.split(SEP)[0] ?? "anonymous";

export class MemoryBoardStore implements BoardStore {
  private boards = new Map<GameId, Array<{ member: string; score: number }>>();
  async add(game: GameId, nick: string, score: number) {
    const list = [...(this.boards.get(game) ?? []), { member: `${nick}${SEP}${randomUUID()}`, score }];
    list.sort((a, b) => b.score - a.score);
    this.boards.set(game, list.slice(0, BOARD_KEEP));
  }
  async top(game: GameId, n: number) {
    return (this.boards.get(game) ?? []).slice(0, n).map((e) => ({ nick: decode(e.member), score: e.score }));
  }
}

class UpstashBoardStore implements BoardStore {
  private redis = Redis.fromEnv();
  async add(game: GameId, nick: string, score: number) {
    await this.redis.zadd(key(game), { score, member: `${nick}${SEP}${randomUUID()}` });
    await this.redis.zremrangebyrank(key(game), 0, -(BOARD_KEEP + 1));
    await this.redis.expire(key(game), BOARD_TTL_SEC);
  }
  async top(game: GameId, n: number) {
    const raw = await this.redis.zrange<(string | number)[]>(key(game), 0, n - 1, {
      rev: true,
      withScores: true,
    });
    const out: BoardEntry[] = [];
    for (let i = 0; i + 1 < raw.length; i += 2)
      out.push({ nick: decode(String(raw[i])), score: Number(raw[i + 1]) });
    return out;
  }
}

let store: BoardStore | null | undefined;
export function boardStore(): BoardStore | null {
  if (store === undefined) store = features.upstash ? new UpstashBoardStore() : null;
  return store;
}

export const topScores = (s: BoardStore, game: GameId) => s.top(game, BOARD_SIZE);
