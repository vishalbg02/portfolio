export const NEARBY: Record<string, string> = {
  work: "Show the Golden Verdict architecture",
  experience: "What did he do at Cove IoT?",
  stack: "Where did he use Spring Boot?",
  github: "Which hackathons has he placed in?",
  ask: "How does GRID decide when not to answer?",
  now: "What is Vishal doing right now?",
  contact: "How do I book a call with him?",
};

export function sectionInView(doc: Document, viewHeight: number): string | null {
  const mid = viewHeight / 2;
  for (const id of Object.keys(NEARBY)) {
    const el = doc.getElementById(id);
    if (!el) continue;
    const r = el.getBoundingClientRect();
    if (r.top <= mid && r.bottom >= mid) return id;
  }
  return null;
}
