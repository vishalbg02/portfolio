export const INSIGHTS_PREF = "grid:insights";
export const INSIGHT_MAX_Q = 200;

export type InsightPayload = { q: string | null; answered: boolean; projects: string[] };

export function insightsOn(storage: Pick<Storage, "getItem"> | null): boolean {
  try {
    return storage?.getItem(INSIGHTS_PREF) === "on";
  } catch {
    return false;
  }
}

export function setInsights(storage: Pick<Storage, "setItem" | "removeItem"> | null, on: boolean): void {
  try {
    if (on) storage?.setItem(INSIGHTS_PREF, "on");
    else storage?.removeItem(INSIGHTS_PREF);
  } catch {}
}

const PRIVATE_PART = new Set(["confirm", "draft", "live", "match", "resume", "interview"]);

export function insightFor(
  question: string,
  answer: {
    mode?: string;
    text: string;
    error?: string;
    parts: Array<{ kind: string; slug?: string }>;
    sources: Array<{ url: string }>;
  },
  answered: boolean,
): InsightPayload | null {
  if (answer.error) return null;
  if (answer.parts.some((p) => PRIVATE_PART.has(p.kind))) return null;
  const slugs = [
    ...answer.parts.flatMap((p) => (p.slug ? [p.slug] : [])),
    ...answer.sources.flatMap((s) => /^\/work\/([a-z0-9-]+)/.exec(s.url)?.[1] ?? []),
  ];
  const q = question.length <= INSIGHT_MAX_Q ? question : null;
  return { q, answered, projects: [...new Set(slugs)].slice(0, 4) };
}

const CHANGED = "grid:insights-changed";

export const localStore = (): Storage | null => {
  try {
    return typeof window === "undefined" ? null : window.localStorage;
  } catch {
    return null;
  }
};

export function subscribeInsights(onChange: () => void): () => void {
  window.addEventListener("storage", onChange);
  window.addEventListener(CHANGED, onChange);
  return () => {
    window.removeEventListener("storage", onChange);
    window.removeEventListener(CHANGED, onChange);
  };
}

export function chooseInsights(on: boolean): void {
  setInsights(localStore(), on);
  window.dispatchEvent(new Event(CHANGED));
}

export function sendInsight(payload: InsightPayload): void {
  void fetch("/api/grid/insight", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(payload),
    keepalive: true,
  }).catch(() => {});
}
