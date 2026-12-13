import "server-only";
import { timingSafeEqual } from "node:crypto";
import { Redis } from "@upstash/redis";
import { profile } from "@/content/profile";
import { looksLikeJobDescription } from "@/lib/ai/agent/jd";
import { features } from "@/lib/env";
import { INSIGHT_MAX_Q } from "./insight-shared";

export const INSIGHT_TTL_SEC = 90 * 86_400;
const KEYS = {
  asked: "vishalbg:grid:asked",
  unanswered: "vishalbg:grid:unanswered",
  projects: "vishalbg:grid:projects",
};
const TOP = 20;

export type Ranked = Array<{ value: string; count: number }>;
export type Insights = { asked: Ranked; unanswered: Ranked; projects: Ranked };

export interface InsightStore {
  bump(key: string, member: string, ttlSec: number): Promise<void>;
  top(key: string, n: number): Promise<Ranked>;
}

export class MemoryInsightStore implements InsightStore {
  private sets = new Map<string, Map<string, number>>();
  async bump(key: string, member: string) {
    const set = this.sets.get(key) ?? new Map<string, number>();
    set.set(member, (set.get(member) ?? 0) + 1);
    this.sets.set(key, set);
  }
  async top(key: string, n: number) {
    return [...(this.sets.get(key) ?? new Map<string, number>())]
      .map(([value, count]) => ({ value, count }))
      .sort((a, b) => b.count - a.count || a.value.localeCompare(b.value))
      .slice(0, n);
  }
}

class UpstashInsightStore implements InsightStore {
  private redis = Redis.fromEnv();
  async bump(key: string, member: string, ttlSec: number) {
    await this.redis.zincrby(key, 1, member);
    await this.redis.expire(key, ttlSec);
  }
  async top(key: string, n: number) {
    const raw = await this.redis.zrange<(string | number)[]>(key, 0, n - 1, { rev: true, withScores: true });
    const out: Ranked = [];
    for (let i = 0; i + 1 < raw.length; i += 2)
      out.push({ value: String(raw[i]), count: Number(raw[i + 1]) });
    return out;
  }
}

let store: InsightStore | null = null;
export const insightStore = (): InsightStore | null =>
  features.upstash ? (store ??= new UpstashInsightStore()) : null;

const EMAIL = /[\w.+-]+@[\w-]+(?:\.[\w-]+)+/g;
const URL_LIKE = /\b(?:https?:\/\/|www\.)\S+/gi;
const PHONE = /\+?\d[\d\s().-]{6,}\d/g;
const LONG_NUMBER = /\b\d{5,}\b/g;

export function scrubQuestion(raw: string): string | null {
  const flat = raw.replace(/\s+/g, " ").trim();
  if (!flat || flat.length > INSIGHT_MAX_Q || looksLikeJobDescription(flat)) return null;
  const clean = flat
    .replace(EMAIL, "[email]")
    .replace(URL_LIKE, "[link]")
    .replace(PHONE, "[number]")
    .replace(LONG_NUMBER, "[number]")
    .toLowerCase()
    .replace(/[?.!\s]+$/, "")
    .slice(0, 160);
  return clean.length >= 3 ? clean : null;
}

const SLUGS = new Set<string>(profile.projects.map((p) => p.slug));

export async function recordInsight(
  input: { q: string | null; answered: boolean; projects: string[] },
  s: InsightStore,
): Promise<void> {
  const q = input.q ? scrubQuestion(input.q) : null;
  if (q) {
    await s.bump(KEYS.asked, q, INSIGHT_TTL_SEC);
    if (!input.answered) await s.bump(KEYS.unanswered, q, INSIGHT_TTL_SEC);
  }
  for (const slug of new Set(input.projects))
    if (SLUGS.has(slug)) await s.bump(KEYS.projects, slug, INSIGHT_TTL_SEC);
}

export async function readInsights(s: InsightStore): Promise<Insights> {
  const [asked, unanswered, projects] = await Promise.all([
    s.top(KEYS.asked, TOP),
    s.top(KEYS.unanswered, TOP),
    s.top(KEYS.projects, TOP),
  ]);
  return { asked, unanswered, projects };
}

export function tokenMatches(given: string, expected: string | undefined): boolean {
  if (!expected || !given) return false;
  const a = Buffer.from(given);
  const b = Buffer.from(expected);
  return a.length === b.length && timingSafeEqual(a, b);
}
