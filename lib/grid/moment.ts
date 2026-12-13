import type { ChatMode, Source } from "@/lib/ai/protocol";

export const MOMENT_MS = 1800;

const NOT_FOUND =
  /\b(?:isn't|is not|not) covered\b|\bcouldn't find\b|\bcould not find\b|\bno information\b|\bdoesn't say\b/i;

export function unanswered(m: { mode?: ChatMode; text: string }): boolean {
  return m.mode === "refusal" || NOT_FOUND.test(m.text);
}

export function momentFor(m: {
  mode?: ChatMode;
  text: string;
  error?: string;
  sources: Source[];
  parts: unknown[];
}): "found" | "missed" | null {
  if (m.error || unanswered(m)) return "missed";
  if (m.sources.length > 0 || m.parts.length > 0) return "found";
  return null;
}
