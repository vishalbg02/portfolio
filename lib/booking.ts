export type CalEvent = { username: string; slug: string };

export function calEvent(link: string | null | undefined): CalEvent | null {
  if (!link) return null;
  try {
    const url = new URL(link);
    if (url.hostname !== "cal.com") return null;
    const [username, slug] = url.pathname.split("/").filter(Boolean);
    return username && slug ? { username, slug } : null;
  } catch {
    return null;
  }
}

export type SlotDay = { key: string; label: string; slots: Array<{ iso: string; label: string }> };

const dayKeyIn = (iso: string, timeZone: string) =>
  new Intl.DateTimeFormat("en-CA", { timeZone, year: "numeric", month: "2-digit", day: "2-digit" }).format(
    new Date(iso),
  );

export function groupSlots(
  isos: readonly string[],
  timeZone: string,
  nowMs: number,
  { days = 3, perDay = 6 }: { days?: number; perDay?: number } = {},
): SlotDay[] {
  const out: SlotDay[] = [];
  const sorted = [...new Set(isos)].filter((iso) => Date.parse(iso) > nowMs).sort();
  for (const iso of sorted) {
    const key = dayKeyIn(iso, timeZone);
    let day = out.find((d) => d.key === key);
    if (!day) {
      if (out.length === days) break;
      day = {
        key,
        label: new Date(iso).toLocaleDateString("en-GB", {
          weekday: "short",
          day: "numeric",
          month: "short",
          timeZone,
        }),
        slots: [],
      };
      out.push(day);
    }
    if (day.slots.length < perDay)
      day.slots.push({
        iso,
        label: new Date(iso).toLocaleTimeString("en-US", { hour: "numeric", minute: "2-digit", timeZone }),
      });
  }
  return out;
}

export function slotHref(calLink: string, iso: string, timeZone: string): string {
  const day = dayKeyIn(iso, timeZone);
  const url = new URL(calLink);
  url.searchParams.set("date", day);
  url.searchParams.set("month", day.slice(0, 7));
  url.searchParams.set("slot", new Date(iso).toISOString());
  return url.toString();
}

export function parseCalSlots(body: unknown): string[] {
  const data = (body as { data?: unknown } | null)?.data;
  if (!data || typeof data !== "object") return [];
  const out: string[] = [];
  for (const list of Object.values(data as Record<string, unknown>)) {
    if (!Array.isArray(list)) continue;
    for (const slot of list) {
      const start = (slot as { start?: unknown } | null)?.start;
      if (typeof start === "string" && !Number.isNaN(Date.parse(start))) out.push(start);
    }
  }
  return out;
}

export const SLOTS_WINDOW_DAYS = 7;
export const MAX_SLOTS = 200;
