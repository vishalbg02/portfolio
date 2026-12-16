import { profile } from "@/content/profile";
import { calEvent, MAX_SLOTS, parseCalSlots, SLOTS_WINDOW_DAYS } from "@/lib/booking";
import { json } from "@/lib/http";

export const revalidate = 300;

const DAY_MS = 86_400_000;
const isoDay = (ms: number) => new Date(ms).toISOString().slice(0, 10);

export async function GET() {
  const event = calEvent(profile.contact.calLink);
  if (!event) return json({ slots: [], source: "none" });
  const now = Date.now();
  const url = new URL("https://api.cal.com/v2/slots");
  url.searchParams.set("eventTypeSlug", event.slug);
  url.searchParams.set("username", event.username);
  url.searchParams.set("start", isoDay(now));
  url.searchParams.set("end", isoDay(now + SLOTS_WINDOW_DAYS * DAY_MS));
  url.searchParams.set("timeZone", "UTC");
  try {
    const res = await fetch(url, {
      headers: { "cal-api-version": "2024-09-04" },
      signal: AbortSignal.timeout(5000),
      next: { revalidate: 300 },
    });
    if (!res.ok) return json({ slots: [], source: "unavailable" });
    const slots = parseCalSlots(await res.json())
      .filter((iso) => Date.parse(iso) > now)
      .slice(0, MAX_SLOTS);
    return json({ slots, source: "cal" }, 200, {
      "Cache-Control": "public, s-maxage=300, stale-while-revalidate=600",
    });
  } catch {
    return json({ slots: [], source: "unavailable" });
  }
}
