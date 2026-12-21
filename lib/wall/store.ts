import "server-only";
import { Redis } from "@upstash/redis";
import { features } from "@/lib/env";
import { normalizeCells, place, WALL_W, type Placement } from "./shared";

const KEY = "vishalbg:wall:v1";

export interface WallStore {
  read(): Promise<string>;
  set(p: Placement): Promise<void>;
  reset(): Promise<void>;
}

export class MemoryWallStore implements WallStore {
  private cells = normalizeCells("");
  async read() {
    return this.cells;
  }
  async set(p: Placement) {
    this.cells = place(this.cells, p);
  }
  async reset() {
    this.cells = normalizeCells("");
  }
}

class UpstashWallStore implements WallStore {
  private redis = Redis.fromEnv();
  async read() {
    return normalizeCells(await this.redis.get<string>(KEY));
  }
  async set(p: Placement) {
    await this.redis.setrange(KEY, p.y * WALL_W + p.x, String(p.c));
  }
  async reset() {
    await this.redis.del(KEY);
  }
}

let store: WallStore | null = null;
export const wallStore = (): WallStore | null =>
  features.upstash ? (store ??= new UpstashWallStore()) : null;
