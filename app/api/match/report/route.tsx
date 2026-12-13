import { renderToBuffer } from "@react-pdf/renderer";
import { z } from "zod";
import { profile } from "@/content/profile";
import { json, sameOrigin } from "@/lib/http";
import { FitReportDocument } from "@/lib/match/FitReportDocument";
import { gradeAll } from "@/lib/match/grade";
import { REPORT_FILENAME } from "@/lib/match/report";
import { ImportanceSchema, MAX_REQUIREMENTS } from "@/lib/match/types";
import { getRetriever } from "@/lib/rag/store";
import { clientKey, rateLimit } from "@/lib/rate-limit";
import { site } from "@/lib/site";

export const runtime = "nodejs";
export const maxDuration = 30;

const Body = z.object({
  mode: z.enum(["ai", "keyword"]),
  requirements: z
    .array(z.object({ skill: z.string().trim().min(1).max(60), importance: ImportanceSchema }))
    .min(1)
    .max(MAX_REQUIREMENTS + 1),
});

export async function POST(req: Request) {
  if (!sameOrigin(req)) return json({ error: "forbidden" }, 403);
  const raw = await req.text();
  if (raw.length > 4_000) return json({ error: "too_large" }, 413);
  let payload: unknown;
  try {
    payload = JSON.parse(raw);
  } catch {
    return json({ error: "invalid_json" }, 400);
  }
  const parsed = Body.safeParse(payload);
  if (!parsed.success) return json({ error: "invalid" }, 400);

  const limit = await rateLimit({ scope: "fit-report", limit: 8, windowSec: 600 }, clientKey(req.headers));
  if (!limit.ok) return json({ error: "rate_limited" }, 429, { "Retry-After": String(limit.retryAfterSec) });

  const now = new Date();
  const result = gradeAll(parsed.data.requirements, getRetriever().chunkList(), now, parsed.data.mode);
  const date = now.toLocaleDateString("en-GB", {
    day: "numeric",
    month: "long",
    year: "numeric",
    timeZone: "UTC",
  });
  const pdf = await renderToBuffer(
    <FitReportDocument result={result} origin={site.url} date={date} name={profile.name} />,
  );
  return new Response(new Uint8Array(pdf), {
    headers: {
      "Content-Type": "application/pdf",
      "Content-Disposition": `attachment; filename="${REPORT_FILENAME}"`,
      "Cache-Control": "no-store",
    },
  });
}
