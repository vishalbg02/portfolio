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

export const PUSH_RESULT: PushLine[] = [
  { text: `To ${new URL(site.url).host}`, tone: "muted" },
  { text: "   message -> inbox", tone: "muted" },
  { text: PUSH_DONE, tone: "accent" },
];

export const pushScriptMs = (lines: number): number => lines * PUSH_LINE_MS;
