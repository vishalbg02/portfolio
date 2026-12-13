import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { buildResumeModel } from "@/lib/resume/model";
import { tailorResume } from "@/lib/resume/tailor";
import { winAnsi } from "@/lib/match/FitReportDocument";
import { FIT_LABEL, fitCounts, reportRequest } from "@/lib/match/report";
import { toMarkdown } from "@/lib/match/markdown";
import type { MatchResult } from "@/lib/match/types";
import { post } from "./helpers/ai";

beforeEach(() => vi.spyOn(console, "info").mockImplementation(() => {}));
afterEach(() => vi.restoreAllMocks());

const load = async () => {
  vi.resetModules();
  return import("@/app/api/match/report/route");
};
const send = (body: unknown, ip = "8.8.4.4") => post("/api/match/report", body, { "x-forwarded-for": ip });
const REQS = [
  { skill: "Java", importance: "high" },
  { skill: "Spring Boot", importance: "high" },
  { skill: "Kubernetes", importance: "low" },
] as const;

const text = (bytes: Uint8Array) => Buffer.from(bytes).toString("latin1");

describe("the fit report", () => {
  it("says matched, partial and missing, in words", () => {
    expect(FIT_LABEL).toEqual({ strong: "Matched", partial: "Partial", gap: "Missing" });
    const r = { counts: { strong: 2, partial: 1, gap: 3 } } as MatchResult;
    expect(fitCounts(r)).toBe("2 matched · 1 partial · 3 missing");
  });

  it("the PDF request carries only requirements, so the server grades them itself", () => {
    const forged = {
      mode: "keyword",
      summary: "Perfect fit",
      counts: { strong: 1, partial: 0, gap: 0 },
      results: [{ requirement: "Kubernetes", importance: "high", match: "strong", evidence: [] }],
    } satisfies MatchResult;
    expect(reportRequest(forged)).toEqual({
      mode: "keyword",
      requirements: [{ skill: "Kubernetes", importance: "high" }],
    });
  });

  it("the server's grade comes from the site text: Kubernetes is missing, Java is matched", async () => {
    const { gradeAll } = await import("@/lib/match/grade");
    const { getRetriever } = await import("@/lib/rag/store");
    const graded = gradeAll([...REQS], getRetriever().chunkList(), new Date(), "keyword");
    expect(Object.fromEntries(graded.results.map((r) => [r.requirement, r.match]))).toMatchObject({
      Java: "strong",
      Kubernetes: "gap",
    });
  });

  it("returns the PDF as a download", async () => {
    const { POST } = await load();
    const res = await POST(send({ mode: "keyword", requirements: REQS }));
    expect(res.status).toBe(200);
    expect(res.headers.get("content-type")).toBe("application/pdf");
    expect(res.headers.get("content-disposition")).toBe('attachment; filename="Vishal_BG_Fit_Report.pdf"');
    expect(res.headers.get("cache-control")).toBe("no-store");
    const bytes = new Uint8Array(await res.arrayBuffer());
    expect(text(bytes.subarray(0, 5))).toBe("%PDF-");
  });

  it("rejects bad bodies and other origins", async () => {
    const { POST } = await load();
    expect((await POST(send({ mode: "keyword", requirements: [] }))).status).toBe(400);
    expect((await POST(send({ mode: "magic", requirements: REQS }))).status).toBe(400);
    expect((await POST(send("not json"))).status).toBe(400);
    const foreign = post(
      "/api/match/report",
      { mode: "keyword", requirements: REQS },
      { origin: "https://evil.example" },
    );
    expect((await POST(foreign)).status).toBe(403);
  });

  it("keeps PDF text inside Helvetica's character set", () => {
    expect(winAnsi("Next.js → Vercel ≥ 2 ✓ “ok” — fine")).toBe("Next.js -> Vercel >= 2 “ok” — fine");
    expect(winAnsi("日本 React")).toBe("React");
  });

  it("the Markdown copy uses the same words, with no coloured emoji", () => {
    const r: MatchResult = {
      mode: "keyword",
      summary: "s",
      counts: { strong: 1, partial: 0, gap: 1 },
      results: [
        { requirement: "Java", importance: "high", match: "strong", evidence: [] },
        { requirement: "Go", importance: "low", match: "gap", evidence: [] },
      ],
    };
    const md = toMarkdown(r, "https://x.test");
    expect(md).toContain("## Java — [x] Matched");
    expect(md).toContain("## Go — [ ] Missing");
    expect(md).not.toMatch(/[\u{1F300}-\u{1FAFF}✅]/u);
  });
});

describe("the résumé before and after", () => {
  it("shows the order before and after for each section that changed, and nothing else changes", () => {
    const base = buildResumeModel();
    const { summary, model } = tailorResume(base, [
      { skill: "Flutter", importance: "high" },
      { skill: "Firebase", importance: "high" },
    ]);
    expect(summary.diff.length).toBeGreaterThan(0);
    expect(summary.diff.length).toBeLessThanOrEqual(4);
    for (const d of summary.diff) {
      expect(d.before).not.toEqual(d.after);
      expect(d.before.length).toBeLessThanOrEqual(4);
    }
    const projects = summary.diff.find((d) => d.section === "Projects");
    if (projects) expect([...projects.after].sort()).toEqual([...projects.before].sort());
    expect(model.projects.map((p) => p.title).sort()).toEqual(base.projects.map((p) => p.title).sort());
  });

  it("no change, no diff", () => {
    const { summary } = tailorResume(buildResumeModel(), [{ skill: "Cobol", importance: "low" }]);
    expect(summary.diff).toEqual([]);
  });
});
