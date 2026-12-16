import { afterEach, describe, expect, it, vi } from "vitest";
import { availability, type Availability } from "@/content/availability";
import { contact } from "@/content/contact";
import { profile } from "@/content/profile";
import { localTime, nightHint, reachStatus, replyPromise } from "@/lib/availability";
import { calEvent, groupSlots, parseCalSlots, slotHref } from "@/lib/booking";
import { pushResult, parseDelivered, PUSH_DONE } from "@/lib/contact/push";
import {
  DEFAULT_PLACEHOLDER,
  MESSAGES,
  TOPICS,
  TOPIC_IDS,
  asksForOrg,
  cleanPage,
  mailtoHref,
  reachKind,
  topicOf,
  validateContact,
} from "@/lib/contact/rules";
import { ContactSchema } from "@/lib/contact/schema";
import { ownerEmail } from "@/lib/email/templates";
import { contactJsonLd } from "@/lib/seo/jsonld";
import { routeIntent } from "@/lib/ai/agent/router";

const IST_NOON = Date.UTC(2026, 11, 14, 6, 30);
const IST_3AM = Date.UTC(2026, 11, 13, 21, 30);
const away: Availability = { ...availability, state: "away", awayUntil: "2027-01-05", awayNote: "On a trek" };

describe("availability file", () => {
  it("agrees with the profile on city and time zone", () => {
    expect(profile.location.startsWith(availability.city)).toBe(true);
    expect(availability.timeZone).toBe(profile.timezone);
  });

  it("is the same contact block the profile validates", () => {
    expect(profile.contact).toEqual(contact);
  });

  it("says when to expect a reply while available", () => {
    const r = reachStatus({ ...availability, state: "available", replyWithin: "a day" });
    expect(r).toMatchObject({
      state: "available",
      label: "Available",
      reply: "Usually replies within a day.",
    });
    expect(replyPromise({ ...availability, state: "available", replyWithin: "a day" })).toBe(
      "usually within a day",
    );
  });

  it("says away, until when, and why", () => {
    const r = reachStatus(away);
    expect(r.label).toBe("Away");
    expect(r.reply).toBe("Away until 5 Jan, so replies will be slower. On a trek.");
    expect(replyPromise(away)).toBe("a little later than usual");
  });

  it("shows his local time and a night hint only at night while available", () => {
    expect(localTime(IST_NOON)).toBe("12:00 PM");
    expect(nightHint(IST_NOON, { ...availability, state: "available" })).toBeNull();
    expect(nightHint(IST_3AM, { ...availability, state: "available" })).toMatch(/night in Bengaluru/);
    expect(nightHint(IST_3AM, away)).toBeNull();
  });
});

describe("booking slots", () => {
  it("reads the Cal.com event from the booking link and nothing else", () => {
    expect(calEvent("https://cal.com/vishal-b-g-02/15min")).toEqual({
      username: "vishal-b-g-02",
      slug: "15min",
    });
    expect(calEvent("https://evil.example/vishal/15min")).toBeNull();
    expect(calEvent("https://cal.com/only-user")).toBeNull();
    expect(calEvent(null)).toBeNull();
    expect(calEvent("not a url")).toBeNull();
  });

  it("parses the v2 slots response and drops anything malformed", () => {
    const body = {
      data: {
        "2026-12-15": [{ start: "2026-12-15T04:30:00.000Z" }, { start: "nope" }, null],
        "2026-12-16": [{ start: "2026-12-16T05:00:00.000Z" }],
        bad: "x",
      },
    };
    expect(parseCalSlots(body)).toEqual(["2026-12-15T04:30:00.000Z", "2026-12-16T05:00:00.000Z"]);
    expect(parseCalSlots(null)).toEqual([]);
    expect(parseCalSlots({ data: 3 })).toEqual([]);
  });

  it("groups future slots by the visitor's day, capped per day and in days", () => {
    const isos = [
      "2026-12-14T05:00:00.000Z",
      "2026-12-15T04:30:00.000Z",
      "2026-12-15T05:00:00.000Z",
      "2026-12-15T05:00:00.000Z",
      "2026-12-15T05:30:00.000Z",
      "2026-12-16T04:30:00.000Z",
      "2026-12-17T04:30:00.000Z",
    ];
    const days = groupSlots(isos, "Asia/Kolkata", IST_NOON, { days: 2, perDay: 2 });
    expect(days.map((d) => d.key)).toEqual(["2026-12-15", "2026-12-16"]);
    expect(days[0]!.slots.map((s) => s.label)).toEqual(["10:00 AM", "10:30 AM"]);
    expect(days[0]!.label).toBe("Tue 15 Dec");
  });

  it("puts a slot on the visitor's own calendar day", () => {
    const [day] = groupSlots(["2026-12-15T04:30:00.000Z"], "America/Los_Angeles", IST_NOON);
    expect(day!.key).toBe("2026-12-14");
    expect(day!.slots[0]!.label).toBe("8:30 PM");
  });

  it("deep-links a slot to the booking page", () => {
    const href = new URL(slotHref(contact.calLink!, "2026-12-15T04:30:00.000Z", "Asia/Kolkata"));
    expect(href.origin + href.pathname).toBe("https://cal.com/vishal-b-g-02/15min");
    expect(href.searchParams.get("date")).toBe("2026-12-15");
    expect(href.searchParams.get("month")).toBe("2026-12");
    expect(href.searchParams.get("slot")).toBe("2026-12-15T04:30:00.000Z");
  });
});

describe("slots route", () => {
  afterEach(() => vi.unstubAllGlobals());

  it("returns future slots from Cal.com", async () => {
    const future = new Date(Date.now() + 86_400_000).toISOString();
    const past = new Date(Date.now() - 86_400_000).toISOString();
    const fetchMock = vi.fn(async () => Response.json({ data: { d: [{ start: future }, { start: past }] } }));
    vi.stubGlobal("fetch", fetchMock);
    const { GET } = await import("@/app/api/slots/route");
    const body = await (await GET()).json();
    expect(body).toEqual({ slots: [future], source: "cal" });
    const url = new URL(String((fetchMock.mock.calls[0] as unknown[])[0]));
    expect(url.searchParams.get("username")).toBe("vishal-b-g-02");
    expect(url.searchParams.get("eventTypeSlug")).toBe("15min");
  });

  it("falls back quietly when Cal.com fails", async () => {
    vi.stubGlobal(
      "fetch",
      vi.fn(async () => new Response("down", { status: 503 })),
    );
    const { GET } = await import("@/app/api/slots/route");
    expect(await (await GET()).json()).toEqual({ slots: [], source: "unavailable" });
    vi.stubGlobal(
      "fetch",
      vi.fn(async () => Promise.reject(new Error("offline"))),
    );
    expect(await (await GET()).json()).toEqual({ slots: [], source: "unavailable" });
  });
});

describe("smart contact form rules", () => {
  it("accepts an email address or a phone number", () => {
    expect(reachKind("asha@example.com")).toBe("email");
    expect(reachKind("+91 98765 43210")).toBe("phone");
    expect(reachKind("(415) 555-0100")).toBe("phone");
    expect(reachKind("12345")).toBeNull();
    expect(reachKind("call me")).toBeNull();
    expect(reachKind("")).toBeNull();
  });

  it("validates with the new message", () => {
    const errors = validateContact({ name: "Asha", email: "nope", org: "", message: "Hello there, Vishal!" });
    expect(errors.ok).toBe(false);
    expect(!errors.ok && errors.errors.email).toBe(MESSAGES.email);
    expect(MESSAGES.email).toBe("Please enter an email address or a phone number.");
  });

  it("has four topics, each with its own placeholder", () => {
    expect(TOPICS.map((t) => t.label)).toEqual([
      "Hiring",
      "Freelance project",
      "Hackathon teammate",
      "Just saying hi",
    ]);
    expect(TOPICS.map((t) => t.tag)).toEqual(["Hiring", "Freelance", "Hackathon", "Hello"]);
    const placeholders = new Set<string>(TOPICS.map((t) => t.placeholder));
    expect(placeholders.size).toBe(4);
    expect(placeholders.has(DEFAULT_PLACEHOLDER)).toBe(false);
    expect(topicOf("nope")).toBeNull();
    expect(asksForOrg("hiring")).toBe(true);
    expect(asksForOrg("hi")).toBe(false);
  });

  it("keeps only a plain site path as the page", () => {
    expect(cleanPage("/work/talnio")).toBe("/work/talnio");
    expect(cleanPage("https://evil.example")).toBe("");
    expect(cleanPage("/a b")).toBe("");
    expect(cleanPage(`/${"x".repeat(300)}`)).toBe("");
    expect(cleanPage(undefined)).toBe("");
  });

  it("parses topic and page on the server, dropping unknown values", () => {
    const base = { name: "Asha Rao", email: "+91 98765 43210", message: "Hello there, Vishal!", website: "" };
    const ok = ContactSchema.safeParse({ ...base, topic: "freelance", page: "/work/talnio" });
    expect(ok.success && ok.data).toMatchObject({ topic: "freelance", page: "/work/talnio" });
    const odd = ContactSchema.safeParse({ ...base, topic: "spam", page: "javascript:alert(1)" });
    expect(odd.success && odd.data).toMatchObject({ topic: "", page: "" });
    for (const id of TOPIC_IDS) expect(ContactSchema.safeParse({ ...base, topic: id }).success).toBe(true);
  });

  it("tags the mailto subject with the topic", () => {
    const href = mailtoHref(contact.email, { name: "Asha", message: "Hi", topic: "hiring" });
    expect(decodeURIComponent(href)).toMatch(/subject=\[Hiring\] /);
  });
});

describe("owner email", () => {
  const base = { name: "Asha Rao", org: "", message: "Hello there", topic: "hackathon", page: "/arcade" };

  it("names the topic and the page in the subject and body", () => {
    const mail = ownerEmail({ ...base, email: "asha@example.com" });
    expect(mail.subject).toMatch(/^\[Hackathon\] /);
    expect(mail.html).toContain("/arcade");
    expect(mail.text).toContain("/arcade");
  });

  it("offers a call button for a phone number and warns that a reply won't reach them", () => {
    const mail = ownerEmail({ ...base, email: "+91 98765 43210" });
    expect(mail.html).toContain('href="tel:+919876543210"');
    expect(mail.text).toMatch(/phone/i);
  });
});

describe("delivery result", () => {
  it("lists each channel that took the message", () => {
    const lines = pushResult(["inbox", "phone"]).map((l) => l.text);
    expect(lines).toContain("   message -> inbox");
    expect(lines).toContain("   message -> phone");
    expect(lines.at(-1)).toBe(PUSH_DONE);
    expect(parseDelivered(["phone", "x", 1])).toEqual(["phone"]);
    expect(parseDelivered("inbox")).toEqual([]);
  });
});

describe("contact structured data", () => {
  it("is a Person with a contact point and a ContactPage", () => {
    const ld = contactJsonLd("/contact");
    const graph = ld["@graph"] as Array<Record<string, unknown>>;
    const person = graph.find((n) => n["@type"] === "Person")!;
    expect(person.email).toBe(`mailto:${contact.email}`);
    expect(person.telephone).toBe("+919663972259");
    expect((person.contactPoint as Record<string, unknown>)["@type"]).toBe("ContactPoint");
    expect(graph.some((n) => n["@type"] === "ContactPage")).toBe(true);
  });
});

describe("GRID knows when he replies", () => {
  it.each([
    "how long does he take to reply?",
    "is vishal available?",
    "what time is it for him",
    "when will he get back to me",
  ])("%s", async (q) => {
    const r = await routeIntent(q);
    expect(r?.parts[0]?.tool).toBe("book_call");
    expect(r?.text).toMatch(/replies|Away/);
    expect(r?.text).toMatch(/in Bengaluru right now/);
  });
});
