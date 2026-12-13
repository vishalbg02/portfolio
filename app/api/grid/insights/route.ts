import { env } from "@/lib/env";
import { json } from "@/lib/http";
import { insightStore, readInsights, tokenMatches } from "@/lib/grid/insights";
import { clientKey, rateLimit } from "@/lib/rate-limit";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export async function GET(req: Request) {
  if (!env.GRID_INSIGHTS_TOKEN) return json({ error: "not_found" }, 404);
  const limit = await rateLimit(
    { scope: "insights-read", limit: 20, windowSec: 600 },
    clientKey(req.headers),
  );
  if (!limit.ok) return json({ error: "rate_limited" }, 429);
  const given = (req.headers.get("authorization") ?? "").replace(/^Bearer\s+/i, "");
  if (!tokenMatches(given, env.GRID_INSIGHTS_TOKEN)) return json({ error: "unauthorized" }, 401);
  const store = insightStore();
  if (!store) return json({ asked: [], unanswered: [], projects: [], stored: false });
  return json({ ...(await readInsights(store)), stored: true }, 200, { "Cache-Control": "no-store" });
}
