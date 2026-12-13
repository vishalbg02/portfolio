import { boardStore, topScores } from "@/lib/arcade/board";
import { SubmitBody, plausible } from "@/lib/arcade/board-shared";
import { isGameId } from "@/lib/arcade/games";
import { checkNickname } from "@/lib/arcade/nickname";
import { json, sameOrigin } from "@/lib/http";
import { clientKey, rateLimit } from "@/lib/rate-limit";

export const runtime = "nodejs";

const NO_STORE = { "Cache-Control": "no-store" };

export async function GET(req: Request) {
  const game = new URL(req.url).searchParams.get("game");
  if (!isGameId(game)) return json({ error: "unknown_game" }, 400, NO_STORE);
  const store = boardStore();
  if (!store) return json({ enabled: false, entries: [] }, 200, NO_STORE);
  const limit = await rateLimit({ scope: "arcade-read", limit: 60, windowSec: 600 }, clientKey(req.headers));
  if (!limit.ok) return json({ error: "rate_limited" }, 429, NO_STORE);
  try {
    return json({ enabled: true, entries: await topScores(store, game) }, 200, NO_STORE);
  } catch {
    return json({ enabled: true, entries: [] }, 200, NO_STORE);
  }
}

export async function POST(req: Request) {
  if (!sameOrigin(req)) return json({ error: "forbidden" }, 403, NO_STORE);
  const raw = await req.text();
  if (raw.length > 400) return json({ error: "too_large" }, 413, NO_STORE);
  let payload: unknown;
  try {
    payload = JSON.parse(raw);
  } catch {
    return json({ error: "invalid_json" }, 400, NO_STORE);
  }
  const parsed = SubmitBody.safeParse(payload);
  if (!parsed.success) return json({ error: "invalid" }, 400, NO_STORE);
  const { game, score, ms, nick } = parsed.data;
  const name = checkNickname(nick);
  if (!name.ok) return json({ error: "nickname", reason: name.reason }, 400, NO_STORE);
  if (!plausible(game, score, ms)) return json({ error: "implausible" }, 400, NO_STORE);
  const store = boardStore();
  if (!store) return json({ ok: false, enabled: false }, 200, NO_STORE);
  const limit = await rateLimit(
    { scope: "arcade-submit", limit: 10, windowSec: 3600 },
    clientKey(req.headers),
  );
  if (!limit.ok) return json({ error: "rate_limited" }, 429, NO_STORE);
  try {
    await store.add(game, name.nick, score);
    return json({ ok: true, enabled: true, entries: await topScores(store, game) }, 200, NO_STORE);
  } catch {
    return json({ error: "unavailable" }, 503, NO_STORE);
  }
}
