import { z } from "zod";
import { env } from "@/lib/env";
import { tokenMatches } from "@/lib/grid/insights";
import { json, readBody, sameOrigin } from "@/lib/http";
import { clientKey, rateLimit } from "@/lib/rate-limit";
import { wallStore } from "@/lib/wall/store";
import {
  GLOBAL_PER_HOUR,
  PER_VISITOR_SEC,
  WALL_COLORS,
  WALL_H,
  WALL_W,
  validPlacement,
  type WallState,
} from "@/lib/wall/shared";

export const runtime = "nodejs";

const Body = z
  .object({
    x: z
      .number()
      .int()
      .min(0)
      .max(WALL_W - 1),
    y: z
      .number()
      .int()
      .min(0)
      .max(WALL_H - 1),
    c: z
      .number()
      .int()
      .min(0)
      .max(WALL_COLORS.length - 1),
  })
  .strict();

const mode = () => env.PIXEL_WALL ?? "on";

export async function GET() {
  const store = wallStore();
  if (!store) return json({ enabled: false, reason: "not_configured" } satisfies WallState);
  if (mode() === "off") return json({ enabled: false, reason: "off" } satisfies WallState);
  try {
    const cells = await store.read();
    return json(
      {
        enabled: true,
        frozen: mode() === "frozen",
        cells,
        w: WALL_W,
        h: WALL_H,
      } satisfies WallState,
      200,
      { "Cache-Control": "public, s-maxage=15, stale-while-revalidate=30" },
    );
  } catch {
    return json({ error: "unavailable" }, 503);
  }
}

export async function POST(req: Request) {
  if (!sameOrigin(req)) return json({ error: "forbidden" }, 403);
  const store = wallStore();
  if (!store || mode() !== "on") return json({ error: "closed" }, 403);
  const body = await readBody(req, 200);
  if (!body.ok) return json({ error: "too_large" }, 413);
  let payload: unknown;
  try {
    payload = JSON.parse(body.text);
  } catch {
    return json({ error: "invalid_json" }, 400);
  }
  const parsed = Body.safeParse(payload);
  if (!parsed.success || !validPlacement(parsed.data)) return json({ error: "invalid" }, 400);
  const visitor = await rateLimit(
    { scope: "wall", limit: 1, windowSec: PER_VISITOR_SEC },
    clientKey(req.headers),
  );
  if (!visitor.ok) return json({ error: "cooldown", retryAfterSec: visitor.retryAfterSec }, 429);
  const all = await rateLimit({ scope: "wall-all", limit: GLOBAL_PER_HOUR, windowSec: 3600 }, "all");
  if (!all.ok) return json({ error: "busy", retryAfterSec: all.retryAfterSec }, 429);
  try {
    await store.set(parsed.data);
    return json({ ok: true, retryAfterSec: PER_VISITOR_SEC });
  } catch {
    return json({ error: "unavailable" }, 503);
  }
}

export async function DELETE(req: Request) {
  if (!env.WALL_ADMIN_TOKEN) return json({ error: "not_found" }, 404);
  const given = (req.headers.get("authorization") ?? "").replace(/^Bearer\s+/i, "");
  if (!tokenMatches(given, env.WALL_ADMIN_TOKEN)) return json({ error: "unauthorized" }, 401);
  const store = wallStore();
  if (!store) return json({ error: "not_configured" }, 404);
  await store.reset();
  return json({ ok: true, reset: true });
}
