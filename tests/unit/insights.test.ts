import { describe, expect, it } from "vitest";
import { SAMPLE_JD } from "@/components/match/sample-jd";
import {
  MemoryInsightStore,
  readInsights,
  recordInsight,
  scrubQuestion,
  tokenMatches,
} from "@/lib/grid/insights";
import { insightFor, insightsOn, setInsights } from "@/lib/grid/insight-shared";

const memoryStorage = () => {
  const m = new Map<string, string>();
  return {
    getItem: (k: string) => m.get(k) ?? null,
    setItem: (k: string, v: string) => void m.set(k, v),
    removeItem: (k: string) => void m.delete(k),
  };
};

describe("GRID insights are opt-in", () => {
  it("off by default, on only after the visitor chooses it, off again when they untick", () => {
    const s = memoryStorage();
    expect(insightsOn(s)).toBe(false);
    setInsights(s, true);
    expect(insightsOn(s)).toBe(true);
    setInsights(s, false);
    expect(insightsOn(s)).toBe(false);
    expect(insightsOn(null)).toBe(false);
  });
});

describe("what is shared", () => {
  const answer = (parts: Array<{ kind: string; slug?: string }>, urls: string[] = []) => ({
    text: "x",
    parts,
    sources: urls.map((url) => ({ url })),
  });

  it("the question, whether it was answered and project slugs only", () => {
    expect(
      insightFor(
        "What did he build with Flutter?",
        answer([{ kind: "project", slug: "talnio" }], ["/work/talnio", "/#stack"]),
        true,
      ),
    ).toEqual({
      q: "What did he build with Flutter?",
      answered: true,
      projects: ["talnio"],
    });
  });

  it("never messages, drafts, job matches, résumés or failed answers", () => {
    for (const kind of ["confirm", "draft", "live", "match", "resume", "interview"])
      expect(insightFor("anything", answer([{ kind }]), true), kind).toBeNull();
    expect(insightFor("q", { ...answer([]), error: "Stopped." }, false)).toBeNull();
  });

  it("drops a long question but still counts the projects", () => {
    expect(insightFor("x".repeat(201), answer([{ kind: "diagram", slug: "golden-verdict" }]), true)).toEqual({
      q: null,
      answered: true,
      projects: ["golden-verdict"],
    });
  });
});

describe("scrubbing on the server", () => {
  it("removes emails, links and numbers, and lower-cases", () => {
    expect(scrubQuestion("I'm priya@acme.dev, call +91 98765 43210 about https://acme.dev/jobs?")).toBe(
      "i'm [email], call [number] about [link]",
    );
    expect(scrubQuestion("Order 1234567 status")).toBe("order [number] status");
  });

  it("never keeps a job description or an over-long question", () => {
    expect(scrubQuestion(SAMPLE_JD)).toBeNull();
    expect(scrubQuestion("y".repeat(201))).toBeNull();
    expect(scrubQuestion("  ")).toBeNull();
  });

  it("counts questions, unanswered ones and known projects only, with nothing else attached", async () => {
    const s = new MemoryInsightStore();
    await recordInsight({ q: "Is he available?", answered: true, projects: ["talnio", "not-a-project"] }, s);
    await recordInsight({ q: "is he available", answered: true, projects: [] }, s);
    await recordInsight({ q: "Does he know Rust?", answered: false, projects: [] }, s);
    expect(await readInsights(s)).toEqual({
      asked: [
        { value: "is he available", count: 2 },
        { value: "does he know rust", count: 1 },
      ],
      unanswered: [{ value: "does he know rust", count: 1 }],
      projects: [{ value: "talnio", count: 1 }],
    });
  });
});

describe("the dashboard key", () => {
  it("matches only the exact key, and nothing when no key is set", () => {
    expect(tokenMatches("abc123", "abc123")).toBe(true);
    expect(tokenMatches("abc124", "abc123")).toBe(false);
    expect(tokenMatches("abc", "abc123")).toBe(false);
    expect(tokenMatches("", "abc123")).toBe(false);
    expect(tokenMatches("abc123", undefined)).toBe(false);
  });
});

describe("the insight routes", () => {
  it("recording is a quiet no-op without a store, and rejects other origins and bad bodies", async () => {
    const { post } = await import("./helpers/ai");
    const { POST } = await import("@/app/api/grid/insight/route");
    const ok = await POST(post("/api/grid/insight", { q: "Is he available?", answered: true, projects: [] }));
    expect(await ok.json()).toEqual({ ok: true, stored: false });
    const foreign = post(
      "/api/grid/insight",
      { q: "x", answered: true, projects: [] },
      { origin: "https://evil.example" },
    );
    expect((await POST(foreign)).status).toBe(403);
    expect((await POST(post("/api/grid/insight", { q: 1, answered: "yes", projects: [] }))).status).toBe(400);
  });

  it("the dashboard does not exist until a key is set", async () => {
    const { GET } = await import("@/app/api/grid/insights/route");
    const res = await GET(
      new Request("http://localhost/api/grid/insights", { headers: { authorization: "Bearer x" } }),
    );
    expect(res.status).toBe(404);
  });
});
