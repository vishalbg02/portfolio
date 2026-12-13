import { z } from "zod";
import { json, sameOrigin } from "@/lib/http";
import { insightStore, recordInsight } from "@/lib/grid/insights";
import { clientKey, rateLimit } from "@/lib/rate-limit";

export const runtime = "nodejs";

const Body = z.object({
  q: z.string().max(400).nullable(),
  answered: z.boolean(),
  projects: z.array(z.string().max(60)).max(4),
});

export async function POST(req: Request) {
  if (!sameOrigin(req)) return json({ error: "forbidden" }, 403);
  const raw = await req.text();
  if (raw.length > 1_000) return json({ error: "too_large" }, 413);
  let payload: unknown;
  try {
    payload = JSON.parse(raw);
  } catch {
    return json({ error: "invalid_json" }, 400);
  }
  const parsed = Body.safeParse(payload);
  if (!parsed.success) return json({ error: "invalid" }, 400);
  const store = insightStore();
  if (!store) return json({ ok: true, stored: false });
  const limit = await rateLimit({ scope: "insight", limit: 30, windowSec: 3600 }, clientKey(req.headers));
  if (!limit.ok) return json({ ok: true, stored: false });
  try {
    await recordInsight(parsed.data, store);
    return json({ ok: true, stored: true });
  } catch {
    return json({ ok: true, stored: false });
  }
}
