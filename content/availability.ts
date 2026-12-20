export type AvailabilityState = "available" | "away";

export type Availability = {
  state: AvailabilityState;
  replyWithin: string;
  awayUntil: string | null;
  awayNote: string | null;
  city: string;
  timeZone: string;
};

export const availability: Availability = {
  state: "available",
  replyWithin: "2–4 hours",
  awayUntil: null,
  awayNote: null,
  city: "Bengaluru",
  timeZone: "Asia/Kolkata",
};
