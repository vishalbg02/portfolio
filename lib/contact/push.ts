import { site } from "@/lib/site";

export type PushLine = { text: string; tone: "prompt" | "muted" | "text" | "accent" };

export const PUSH_LINE_MS = 240;
export const PUSH_DONE = "✓ deployed";

type Message = { name: string; email: string; org?: string; message: string };

export const objectCount = (m: Message): number =>
  [m.name, m.email, m.org ?? "", m.message].filter((v) => v.trim().length > 0).length;

export const byteSize = (m: Message): number => new TextEncoder().encode(JSON.stringify(m)).length;

export function pushLines(m: Message): PushLine[] {
  const n = objectCount(m);
  const bytes = byteSize(m);
  return [
    { text: "$ git push origin message", tone: "prompt" },
    { text: `Enumerating objects: ${n}, done.`, tone: "muted" },
    { text: `Writing objects: 100% (${n}/${n}), ${bytes} bytes, done.`, tone: "muted" },
    { text: "remote: delivering to Vishal's inbox…", tone: "text" },
  ];
}

export type Destination = "inbox" | "phone";

export function pushResult(delivered: readonly Destination[] = ["inbox"]): PushLine[] {
  const to: Destination[] = delivered.length > 0 ? [...delivered] : ["inbox"];
  return [
    { text: `To ${new URL(site.url).host}`, tone: "muted" },
    ...to.map((d): PushLine => ({ text: `   message -> ${d}`, tone: "muted" })),
    { text: PUSH_DONE, tone: "accent" },
  ];
}

export const PUSH_RESULT: PushLine[] = pushResult();

export const parseDelivered = (v: unknown): Destination[] =>
  Array.isArray(v) ? v.filter((d): d is Destination => d === "inbox" || d === "phone") : [];

export const pushScriptMs = (lines: number): number => lines * PUSH_LINE_MS;
