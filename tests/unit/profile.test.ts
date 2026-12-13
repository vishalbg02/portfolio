import { describe, expect, it } from "vitest";
import { profile, projectBySlug } from "@/content/profile";
import { ProfileSchema, filledMetrics } from "@/lib/content/profile-schema";

describe("profile (single source of truth)", () => {
  it("parses against the schema", () => {
    expect(() => ProfileSchema.parse(profile)).not.toThrow();
  });

  it("has the five featured projects with unique slugs", () => {
    expect(profile.projects.map((p) => p.slug)).toEqual([
      "golden-verdict",
      "global-fire-harmonization",
      "talnio",
      "lansymphony",
      "virtual-tour",
    ]);
  });

  it("keeps unknown values null instead of inventing them", () => {
    expect(profile.contact.calLink).toBe("https://cal.com/vishal-b-g-02/15min"); // his public Cal.com page
    expect(projectBySlug("talnio")?.live).toBeNull();
    // its public code, ZeroConnect (Vishal named it, 2026-10-06); still no live URL: it is a desktop app
    expect(projectBySlug("lansymphony")?.repo).toBe(
      "https://github.com/sambhav302005-coder/ZeroConnect---Secure-P2P-Communication-Platform",
    );
    expect(projectBySlug("lansymphony")?.live).toBeNull();
    expect(projectBySlug("golden-verdict")?.period).toBe("Jan 2026 – May 2026"); // he confirmed it ended in May 2026
    expect(projectBySlug("virtual-tour")?.period).toBe("Jan 2025"); // from his résumé
  });

  it("marks at most one experience as current", () => {
    expect(profile.experience.filter((e) => e.current).length).toBeLessThanOrEqual(1);
  });

  it("rejects duplicate project slugs", () => {
    const bad = { ...profile, projects: [...profile.projects.slice(0, 4), profile.projects[0]] };
    expect(ProfileSchema.safeParse(bad).success).toBe(false);
  });

  it("keeps the also-built tier apart: its own slugs, a public repo each, no clash with the featured ones", () => {
    expect(profile.alsoBuilt.map((p) => p.slug)).toEqual([
      "suraksha-ai",
      "intelligent-multi-mode-ai-agent",
      "ksp-crimemind-ai",
      "zeroconnect-workspace",
    ]);
    for (const p of profile.alsoBuilt) expect(p.repo).toMatch(/^https:\/\/github\.com\/vishalbg02\//);
    const clash = { ...profile, alsoBuilt: [{ ...profile.alsoBuilt[0]!, slug: "talnio" }] };
    expect(ProfileSchema.safeParse(clash).success).toBe(false);
  });

  it("shows a metric only once it has a value", () => {
    expect(
      filledMetrics([
        { label: "Installs", value: null, ask: "x" },
        { label: "Teams", value: "20+", ask: "y" },
      ]),
    ).toEqual([{ label: "Teams", value: "20+" }]);
    const open = [...profile.projects, ...profile.alsoBuilt].flatMap((p) =>
      p.metrics.filter((m) => m.value === null).map((m) => `${p.slug}: ${m.label}`),
    );
    expect(open).toEqual([
      "golden-verdict: Clients served",
      "global-fire-harmonization: Space Apps result",
      "talnio: Play Store installs",
      "virtual-tour: Visitors",
      "ksp-crimemind-ai: Datathon result",
    ]);
  });

  it("rejects malformed contact data", () => {
    const bad = { ...profile, contact: { ...profile.contact, email: "not-an-email" } };
    expect(ProfileSchema.safeParse(bad).success).toBe(false);
  });
});
