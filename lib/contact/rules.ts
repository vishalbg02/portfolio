/**
 * Contact-form rules WITHOUT Zod, so the client bundle stays small (Zod is ~90 KB gzipped).
 * The server validates with the Zod schema in ./schema.ts, built from the same LIMITS; a unit test
 * keeps the two in agreement.
 */
export const LIMITS = {
  name: { min: 2, max: 80 },
  email: { max: 200 },
  org: { max: 120 },
  message: { min: 10, max: 2000 },
  page: { max: 200 },
} as const;

export const TOPICS = [
  {
    id: "hiring",
    label: "Hiring",
    tag: "Hiring",
    placeholder: "The role, the team, and when you'd like to talk.",
  },
  {
    id: "freelance",
    label: "Freelance project",
    tag: "Freelance",
    placeholder: "What you'd like built, a rough scope, and when you'd like to start.",
  },
  {
    id: "hackathon",
    label: "Hackathon teammate",
    tag: "Hackathon",
    placeholder: "The event, its dates, and what you're thinking of building.",
  },
  {
    id: "hi",
    label: "Just saying hi",
    tag: "Hello",
    placeholder: "Say hello, ask a question, or tell me what you thought of the site.",
  },
] as const;

export type TopicId = (typeof TOPICS)[number]["id"];
export const TOPIC_IDS = TOPICS.map((t) => t.id) as readonly TopicId[];
export const DEFAULT_PLACEHOLDER = "What's on your mind?";
export const isTopic = (v: unknown): v is TopicId => (TOPIC_IDS as readonly unknown[]).includes(v);
export const topicOf = (id: string | undefined) => TOPICS.find((t) => t.id === id) ?? null;
export const asksForOrg = (id: string | undefined) => id === "hiring" || id === "freelance";

export const MESSAGES = {
  nameMin: "Please enter your name.",
  nameMax: "That name is too long.",
  email: "Please enter an email address or a phone number.",
  org: "Keep this under 120 characters.",
  messageMin: "Tell me a little more (at least 10 characters).",
  messageMax: "Please keep it under 2,000 characters.",
} as const;

export type ContactField = "name" | "email" | "org" | "message";
export type ContactErrors = Partial<Record<ContactField, string>>;
export type ContactValues = {
  name: string;
  email: string;
  org?: string;
  message: string;
  website?: string;
  topic?: string;
  page?: string;
};
export type ContactData = {
  name: string;
  email: string;
  org: string;
  message: string;
  website: string;
  topic: TopicId | "";
  page: string;
};

const EMAIL = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/;
const PHONE_CHARS = /^\+?[\d\s().-]+$/;

export type ReachKind = "email" | "phone";

export function reachKind(raw: string): ReachKind | null {
  const v = raw.trim();
  if (!v || v.length > LIMITS.email.max) return null;
  if (EMAIL.test(v)) return "email";
  const digits = v.replace(/\D/g, "");
  return PHONE_CHARS.test(v) && digits.length >= 7 && digits.length <= 15 ? "phone" : null;
}

export const cleanPage = (raw: string | undefined) => {
  const v = (raw ?? "").trim();
  return /^\/[^\s]*$/.test(v) && v.length <= LIMITS.page.max ? v : "";
};

export function validateContact(
  input: ContactValues,
): { ok: true; data: ContactData } | { ok: false; errors: ContactErrors } {
  const name = input.name.trim();
  const email = input.email.trim();
  const org = (input.org ?? "").trim();
  const message = input.message.trim();
  const website = input.website ?? "";
  const topic = isTopic(input.topic) ? input.topic : "";
  const page = cleanPage(input.page);
  const errors: ContactErrors = {};

  if (name.length < LIMITS.name.min) errors.name = MESSAGES.nameMin;
  else if (name.length > LIMITS.name.max) errors.name = MESSAGES.nameMax;
  if (!reachKind(email)) errors.email = MESSAGES.email;
  if (org.length > LIMITS.org.max) errors.org = MESSAGES.org;
  if (message.length < LIMITS.message.min) errors.message = MESSAGES.messageMin;
  else if (message.length > LIMITS.message.max) errors.message = MESSAGES.messageMax;

  return Object.keys(errors).length > 0
    ? { ok: false, errors }
    : { ok: true, data: { name, email, org, message, website, topic, page } };
}

/** Strip CR/LF and control characters so user text can never inject mail headers. */
export const singleLine = (s: string) => s.replace(/[\r\n\u0000-\u001f\u007f]+/g, " ").trim();

export function mailtoHref(
  to: string,
  data: { name?: string; org?: string; message?: string; topic?: string },
): string {
  const tag = topicOf(data.topic)?.tag;
  const subject = `${tag ? `[${tag}] ` : ""}Hello Vishal — ${singleLine(data.name ?? "") || "portfolio message"}`;
  const lines = [
    data.message ?? "",
    "",
    data.name ? `— ${singleLine(data.name)}` : "",
    data.org ? singleLine(data.org) : "",
  ];
  const body = lines.join("\n").trim();
  return `mailto:${to}?subject=${encodeURIComponent(subject)}&body=${encodeURIComponent(body)}`;
}
