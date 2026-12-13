export type RegexMatch = { index: number; text: string; groups: string[] };
export type RegexResult = { ok: true; matches: RegexMatch[]; capped: boolean } | { ok: false; error: string };

export const MAX_PATTERN = 300;
export const MAX_TEXT = 5000;
export const MAX_MATCHES = 500;

export function runRegex(pattern: string, flags: string, text: string): RegexResult {
  if (pattern.length > 300) return { ok: false, error: "Pattern is too long (300 characters at most)." };
  if (text.length > 5000) return { ok: false, error: "Test text is too long (5,000 characters at most)." };
  if (!/^[dgimsuyv]*$/.test(flags) || new Set(flags).size !== flags.length)
    return { ok: false, error: "Flags can be any of d g i m s u v y, each once." };
  let re: RegExp;
  try {
    re = new RegExp(pattern, flags.includes("g") ? flags : flags + "g");
  } catch (e) {
    return { ok: false, error: (e as Error).message };
  }
  const matches: RegexMatch[] = [];
  let m: RegExpExecArray | null;
  while ((m = re.exec(text)) !== null) {
    matches.push({ index: m.index, text: m[0], groups: m.slice(1).map((g) => g ?? "") });
    if (m[0] === "") re.lastIndex++;
    if (matches.length >= 500) return { ok: true, matches, capped: true };
    if (!flags.includes("g")) break;
  }
  return { ok: true, matches, capped: false };
}

export function segments(text: string, matches: RegexMatch[]): Array<{ text: string; hit: boolean }> {
  const out: Array<{ text: string; hit: boolean }> = [];
  let at = 0;
  for (const m of matches) {
    if (m.text === "" || m.index < at) continue;
    if (m.index > at) out.push({ text: text.slice(at, m.index), hit: false });
    out.push({ text: m.text, hit: true });
    at = m.index + m.text.length;
  }
  if (at < text.length) out.push({ text: text.slice(at), hit: false });
  return out;
}
