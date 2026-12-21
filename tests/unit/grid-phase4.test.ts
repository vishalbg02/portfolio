import { describe, expect, it } from "vitest";
import { profile } from "@/content/profile";
import { rankShowcase, showcase } from "@/lib/ai/agent/router";
import { excerptOf, SourceRegistry, EXCERPT_MAX } from "@/lib/ai/agent/sources";
import { citationLabels, citationOrder } from "@/lib/ai/sanitize";
import { idlePipeline, pipelineReduce, traceLines, type StageSignal } from "@/lib/grid/stages";

describe("decisive picks", () => {
  it("names one pick with its reason and a runner-up, citing both", () => {
    for (const q of [
      "show me his best backend work",
      "what is his best work?",
      "his most impressive project",
    ]) {
      const r = showcase(q.toLowerCase().replace(/[?]/g, ""))!;
      expect(r, q).not.toBeNull();
      expect(r.text).toMatch(
        /^His strongest .*work is .+: (?:it uses \d+ of his .*skills \(.+\)|it is where he used .+)/,
      );
      expect(r.text).toMatch(/Runner-up: .+, with \d+ of them\. \[2\]$/);
      expect(r.text).toContain("[1]");
      expect(r.sources).toHaveLength(2);
      expect(r.parts.length).toBeGreaterThanOrEqual(1);
    }
  });

  it("the pick is the place that used the most skills in that area, and the counts are real", () => {
    const ranked = rankShowcase(["backend", "dataCloud"]);
    const r = showcase("show me his best backend work")!;
    const top = ranked[0]!;
    expect(r.text).toContain(`uses ${top.skills.length} of his backend skills`);
    for (let i = 1; i < ranked.length; i++)
      expect(ranked[i - 1]!.skills.length).toBeGreaterThanOrEqual(ranked[i]!.skills.length);
  });

  it("says a project is live only when the profile has a live URL", () => {
    const r = showcase("what is his best work")!;
    const live = profile.projects.filter((p) => p.live).map((p) => p.name);
    if (/and it is live/.test(r.text)) expect(live.some((n) => r.text.includes(n))).toBe(true);
  });

  it("one skill reads as a sentence, not '1 of his skills'", () => {
    const r = showcase("best ai project")!;
    expect(r.text).not.toMatch(/\b1 of his/);
  });

  it("a plain list request is not turned into a pick", () => {
    expect(showcase("show me his projects")).toBeNull();
  });
});

describe("citations", () => {
  it("numbers citations in reading order, so the first one read is [1]", () => {
    const text = "Built on Spring [3]. Deployed on Vercel [1][3]. Tested [2].";
    expect(citationOrder(text, 3)).toEqual([3, 1, 2]);
    expect([...citationLabels(text, 3)]).toEqual([
      [3, 1],
      [1, 2],
      [2, 3],
    ]);
  });

  it("drops numbers that point at no source, and reads the model's 【n】 form", () => {
    expect(citationOrder("A [9]. B 【2】. C [0].", 3)).toEqual([2]);
  });

  it("every source carries a short excerpt of the exact passage the model saw", () => {
    const reg = new SourceRegistry();
    const long = "word ".repeat(200);
    reg.add([
      { id: "a", title: "A", url: "/#a", text: "  Short   passage. " },
      { id: "b", title: "B", url: "/#b", text: long },
    ]);
    reg.addLink("c", "C", "/work/c");
    const [a, b, c] = reg.all();
    expect(a!.excerpt).toBe("Short passage.");
    expect(b!.excerpt!.length).toBeLessThanOrEqual(EXCERPT_MAX + 1);
    expect(b!.excerpt!.endsWith("…")).toBe(true);
    expect(c!.excerpt).toBeUndefined();
    expect(excerptOf("x")).toBe("x");
  });
});

describe("the trace in the chat", () => {
  const run = (sigs: StageSignal[]) => sigs.reduce(pipelineReduce, idlePipeline());

  it("follows the real stages: searching, found n, ranking, answering", () => {
    expect(traceLines(run([{ kind: "question" }]))).toEqual([
      { step: "route", label: "Reading the question", state: "active" },
    ]);
    const searching = run([
      { kind: "question" },
      { kind: "stage", s: "route", state: "skip" },
      { kind: "stage", s: "retrieve", state: "start" },
    ]);
    expect(traceLines(searching).map((l) => l.label)).toEqual(["Searching the site"]);
    const answering = run([
      { kind: "question" },
      { kind: "stage", s: "route", state: "skip" },
      { kind: "stage", s: "retrieve", state: "start" },
      { kind: "stage", s: "retrieve", state: "done", n: 9 },
      { kind: "stage", s: "rank", state: "done", n: 5 },
      { kind: "stage", s: "answer", state: "start" },
    ]);
    expect(traceLines(answering)).toEqual([
      { step: "retrieve", label: "Found 9 passages", state: "done" },
      { step: "rank", label: "Kept the best 5", state: "done" },
      { step: "answer", label: "Answering", state: "active" },
    ]);
    const done = pipelineReduce(answering, { kind: "end" });
    expect(traceLines(done).at(-1)).toEqual({ step: "answer", label: "Answered", state: "done" });
  });

  it("a request the router answers says so: no model", () => {
    const routed = run([
      { kind: "question" },
      { kind: "stage", s: "route", state: "done" },
      { kind: "stage", s: "retrieve", state: "skip" },
      { kind: "stage", s: "rank", state: "skip" },
      { kind: "stage", s: "answer", state: "start" },
      { kind: "end" },
    ]);
    expect(traceLines(routed).map((l) => l.label)).toEqual([
      "Matched a request, no model needed",
      "Answered",
    ]);
  });

  it("a refusal says nothing was close enough", () => {
    const refused = run([
      { kind: "question" },
      { kind: "stage", s: "retrieve", state: "done", n: 5 },
      { kind: "stage", s: "rank", state: "done", n: 0 },
    ]);
    expect(traceLines(refused)[1]!.label).toBe("Nothing close enough");
  });

  it("one passage is singular", () => {
    const one = run([{ kind: "question" }, { kind: "stage", s: "retrieve", state: "done", n: 1 }]);
    expect(traceLines(one)[0]!.label).toBe("Found 1 passage");
  });
});

describe("answers end on a fact", () => {
  it("drops a closing offer or question, since follow-up buttons do that job", async () => {
    const { dropClosingQuestion } = await import("@/lib/ai/sanitize");
    expect(dropClosingQuestion("He built Talnio with Flutter [1]. Want me to open the case study?")).toBe(
      "He built Talnio with Flutter [1].",
    );
    expect(dropClosingQuestion("He knows Java [2].\n\nWould you like to see the diagram?")).toBe(
      "He knows Java [2].",
    );
    expect(dropClosingQuestion("Golden Verdict is live [1]. Let me know if you need more.")).toBe(
      "Golden Verdict is live [1].",
    );
  });

  it("keeps a real question the answer is about, and never empties an answer", async () => {
    const { dropClosingQuestion } = await import("@/lib/ai/sanitize");
    expect(dropClosingQuestion("Is he available? Yes, from June [1].")).toBe(
      "Is he available? Yes, from June [1].",
    );
    expect(dropClosingQuestion("Want me to open it?")).toBe("Want me to open it?");
    expect(dropClosingQuestion("He used Spring Boot [1]. Should I mention he also used Java.")).toBe(
      "He used Spring Boot [1]. Should I mention he also used Java.",
    );
  });
});

describe("slash commands", () => {
  it("the menu shows only while a command is being typed", async () => {
    const { slashMatches } = await import("@/lib/grid/slash");
    expect(slashMatches("/").length).toBeGreaterThanOrEqual(5);
    expect(slashMatches("/ro").map((c) => c.name)).toEqual(["/roast-my-resume"]);
    expect(slashMatches("/hire me")).toEqual([]);
    expect(slashMatches("hire")).toEqual([]);
  });

  it("each command answers safely, from the profile, with nothing sent", async () => {
    const { routeIntent } = await import("@/lib/ai/agent/router");
    const hire = (await routeIntent("/hire"))!;
    expect(hire.parts.map((p) => p.tool)).toEqual(["brief_me", "book_call"]);
    const coffee = (await routeIntent("/coffee"))!;
    expect(coffee.parts.map((p) => p.part.kind)).toEqual(["book"]);
    const roast = (await routeIntent("/roast-my-resume"))!;
    expect(roast.text).toMatch(/^Roast, as ordered\./);
    expect(roast.text).toContain(`${profile.projects.length} featured projects`);
    expect(roast.text).toContain(`${profile.recognition.length} hackathon podiums`);
    for (const r of [hire, coffee, roast]) expect(r.parts.some((p) => p.part.kind === "confirm")).toBe(false);
  });

  it("an unknown command lists the real ones instead of reaching the model", async () => {
    const { routeIntent } = await import("@/lib/ai/agent/router");
    const r = (await routeIntent("/rm -rf"))!;
    expect(r.text).toMatch(/^I don't know \/rm\. Try \/hire, /);
    expect(r.parts).toEqual([]);
  });

  it("a slash inside a sentence is a normal question", async () => {
    const { routeSlash } = await import("@/lib/ai/agent/slash");
    const { briefing } = await import("@/lib/ai/agent/router");
    expect(routeSlash("does he know CI/CD", briefing)).toBeNull();
  });
});

describe("face moments", () => {
  it("found when the answer has sources or a card, missed when it could not answer", async () => {
    const { momentFor } = await import("@/lib/grid/moment");
    const src = [{ n: 1, title: "A", url: "/" }];
    expect(momentFor({ text: "He did [1].", sources: src, parts: [] })).toBe("found");
    expect(momentFor({ mode: "refusal", text: "I couldn't find that", sources: [], parts: [] })).toBe(
      "missed",
    );
    expect(momentFor({ text: "Kubernetes isn't covered on this site.", sources: [], parts: [] })).toBe(
      "missed",
    );
    expect(momentFor({ text: "Hi.", sources: [], parts: [], error: "Stopped." })).toBe("missed");
    expect(momentFor({ text: "Hi.", sources: [], parts: [] })).toBeNull();
  });
});

describe("page actions", () => {
  it("'show me Talnio' answers with the card and opens it on the Work stage", async () => {
    const { routeIntent } = await import("@/lib/ai/agent/router");
    const r = (await routeIntent("Show me Talnio"))!;
    expect(r.parts.map((p) => p.part.kind)).toEqual(["project", "demo"]);
    expect(r.parts[1]!.part).toMatchObject({ slug: "talnio", beat: null });
    expect(r.text).toContain("open on the Work stage");
  });

  it("just the name shows the card and moves nothing", async () => {
    const { routeIntent } = await import("@/lib/ai/agent/router");
    const r = (await routeIntent("talnio"))!;
    expect(r.parts.map((p) => p.part.kind)).toEqual(["project"]);
  });

  it("'play the LanSymphony walkthrough' starts it on the page", async () => {
    const { routeIntent } = await import("@/lib/ai/agent/router");
    const r = (await routeIntent("Play the LanSymphony walkthrough"))!;
    expect(r.parts[0]!.part).toMatchObject({ kind: "demo", slug: "lansymphony" });
  });
});

describe("the GRID pointer", () => {
  it("aims near the top-left of the target, inside the visible page", async () => {
    const { aimFor } = await import("@/lib/grid/pointer");
    const view = { w: 1440, h: 900, right: 1440 };
    expect(aimFor({ left: 200, top: 300, width: 400, height: 60 }, view)).toEqual({ x: 228, y: 320 });
    expect(aimFor({ left: -50, top: -40, width: 20, height: 10 }, view)).toEqual({ x: 16, y: 16 });
    expect(aimFor({ left: 1400, top: 880, width: 300, height: 60 }, view)).toEqual({ x: 1376, y: 852 });
  });

  it("keeps out of a docked GRID panel", async () => {
    const { aimFor } = await import("@/lib/grid/pointer");
    expect(aimFor({ left: 1200, top: 100, width: 200, height: 40 }, { w: 1440, h: 900, right: 1020 }).x).toBe(
      956,
    );
  });
});

describe("persona kits", () => {
  it("every kit question is answered by a tool or by passages that clear the refusal threshold", async () => {
    const { MODE_KIT } = await import("@/lib/ai/modes");
    const { routeIntent } = await import("@/lib/ai/agent/router");
    const { retrieveFor, RELEVANCE_MIN } = await import("@/lib/ai/agent/retrieval");
    const asks = Object.values(MODE_KIT).flatMap((k) => k!.items.flatMap((i) => (i.ask ? [i.ask] : [])));
    expect(asks.length).toBeGreaterThanOrEqual(7);
    for (const q of asks) {
      const routed = await routeIntent(q);
      if (routed) continue;
      const r = await retrieveFor([{ role: "user", content: q }]);
      expect(r.coverage, q).toBeGreaterThanOrEqual(RELEVANCE_MIN);
    }
  });

  it("the recruiter kit's résumé is a tailored PDF card, and its summary is the brief", async () => {
    const { MODE_KIT } = await import("@/lib/ai/modes");
    const { routeIntent } = await import("@/lib/ai/agent/router");
    const items = MODE_KIT.recruiter!.items;
    const tailor = (await routeIntent(items.find((i) => i.label === "Tailored résumé")!.ask!))!;
    expect(tailor.parts[0]!.part.kind).toBe("resume");
    const brief = (await routeIntent(items.find((i) => i.label === "30-second summary")!.ask!))!;
    expect(brief.parts[0]!.part.kind).toBe("brief");
    expect(items.find((i) => i.label === "Fit score")!.action).toBe("jd");
  });
});

describe("while you're here", () => {
  it("each section's suggestion can be answered", async () => {
    const { NEARBY } = await import("@/lib/grid/nearby");
    const { routeIntent } = await import("@/lib/ai/agent/router");
    const { retrieveFor, RELEVANCE_MIN } = await import("@/lib/ai/agent/retrieval");
    for (const q of Object.values(NEARBY)) {
      if (await routeIntent(q)) continue;
      const r = await retrieveFor([{ role: "user", content: q }]);
      expect(r.coverage, q).toBeGreaterThanOrEqual(RELEVANCE_MIN);
    }
  });
});

describe("the selection chip", () => {
  it("sits just below-right of the cursor after a mouse selection, and over the selection otherwise", async () => {
    const { chipSpot } = await import("@/components/grid/SelectionAsk");
    const view = { w: 1440, h: 900 };
    const rect = { left: 300, top: 400, width: 200, bottom: 420 };
    expect(chipSpot({ x: 500, y: 410, at: 1000 }, rect, 1200, view)).toEqual({
      x: 514,
      y: 424,
      below: true,
      atCursor: true,
    });
    expect(chipSpot({ x: 500, y: 410, at: 0 }, rect, 5000, view)).toEqual({
      x: 400,
      y: 392,
      below: false,
      atCursor: false,
    });
    expect(chipSpot({ x: 1435, y: 895, at: 0 }, rect, 10, view)).toMatchObject({ x: 1250, y: 860 });
  });
});

describe("the recruiter kit's tailored résumé", () => {
  it("names real skills, so the card shows what moved", async () => {
    const { MODE_KIT } = await import("@/lib/ai/modes");
    const { routeIntent } = await import("@/lib/ai/agent/router");
    const ask = MODE_KIT.recruiter!.items.flatMap((k) =>
      "ask" in k && k.ask && /Tailor/.test(k.ask) ? [k.ask] : [],
    )[0]!;
    const r = await routeIntent(ask);
    const part = r!.parts.find((p) => p.part.kind === "resume")!.part as { diff: unknown[] };
    expect(part.diff.length).toBeGreaterThan(0);
  });
});
