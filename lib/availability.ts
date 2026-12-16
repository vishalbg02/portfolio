import { availability, type Availability, type AvailabilityState } from "@/content/availability";
import { isNight } from "@/lib/night";

export type Reach = {
  state: AvailabilityState;
  label: "Available" | "Away";
  reply: string;
  city: string;
};

const formatDay = (iso: string) =>
  new Date(`${iso}T00:00:00Z`).toLocaleDateString("en-GB", {
    day: "numeric",
    month: "short",
    timeZone: "UTC",
  });

export function reachStatus(a: Availability = availability): Reach {
  if (a.state === "away") {
    const until = a.awayUntil ? ` until ${formatDay(a.awayUntil)}` : "";
    const note = a.awayNote ? ` ${a.awayNote.trim().replace(/\.?$/, ".")}` : "";
    return {
      state: "away",
      label: "Away",
      reply: `Away${until}, so replies will be slower.${note}`,
      city: a.city,
    };
  }
  return {
    state: "available",
    label: "Available",
    reply: `Usually replies within ${a.replyWithin}.`,
    city: a.city,
  };
}

export function localTime(nowMs: number, a: Availability = availability): string {
  return new Date(nowMs).toLocaleTimeString("en-US", {
    hour: "numeric",
    minute: "2-digit",
    timeZone: a.timeZone,
  });
}

export function nightHint(nowMs: number, a: Availability = availability): string | null {
  return a.state === "available" && isNight(nowMs)
    ? `It's night in ${a.city}, so expect a reply in the morning.`
    : null;
}

export const replyPromise = (a: Availability = availability) =>
  a.state === "available" ? `usually within ${a.replyWithin}` : "a little later than usual";
