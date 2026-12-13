import "server-only";
import { Redis } from "@upstash/redis";
import { features } from "@/lib/env";
import type { ProjectStatus } from "./types";

export const HISTORY_WINDOW_MS = 24 * 3_600_000;
const KEEP = 400;
const key = (slug: string) => `vishalbg:status:${slug}`;

export type Sample = { t: number; up: boolean; ms: number | null };
export type Uptime = { checks: number; up: number; avgMs: number | null };

let redis: Redis | null = null;
const client = () => (features.upstash ? (redis ??= Redis.fromEnv()) : null);

export function summarize(samples: Sample[], now: number): Uptime {
  const recent = samples.filter((s) => now - s.t <= HISTORY_WINDOW_MS);
  const timed = recent.flatMap((s) => (s.up && s.ms !== null ? [s.ms] : []));
  return {
    checks: recent.length,
    up: recent.filter((s) => s.up).length,
    avgMs: timed.length ? Math.round(timed.reduce((a, b) => a + b, 0) / timed.length) : null,
  };
}

export async function recordProbe(s: ProjectStatus): Promise<void> {
  const r = client();
  if (!r || s.state === null) return;
  const sample: Sample = {
    t: Date.parse(s.checkedAt) || Date.now(),
    up: s.state !== "offline",
    ms: s.latencyMs,
  };
  await r.lpush(key(s.slug), JSON.stringify(sample));
  await r.ltrim(key(s.slug), 0, KEEP - 1);
  await r.expire(key(s.slug), 2 * 86_400);
}

const parseSample = (raw: unknown): Sample | null => {
  const v = (typeof raw === "string" ? JSON.parse(raw) : raw) as Partial<Sample>;
  return typeof v?.t === "number" && typeof v.up === "boolean"
    ? { t: v.t, up: v.up, ms: typeof v.ms === "number" ? v.ms : null }
    : null;
};

export async function readUptime(slugs: string[], now: number): Promise<Record<string, Uptime> | null> {
  const r = client();
  if (!r) return null;
  try {
    const lists = await Promise.all(slugs.map((s) => r.lrange<unknown>(key(s), 0, KEEP - 1)));
    return Object.fromEntries(
      slugs.map((s, i) => [
        s,
        summarize(
          lists[i]!.flatMap((x) => parseSample(x) ?? []),
          now,
        ),
      ]),
    );
  } catch {
    return null;
  }
}
