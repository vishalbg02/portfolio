import type { MatchLevel, MatchResult } from "./types";

export const FIT_LABEL: Record<MatchLevel, string> = {
  strong: "Matched",
  partial: "Partial",
  gap: "Missing",
};

export const FIT_ORDER: MatchLevel[] = ["strong", "partial", "gap"];

export const REPORT_FILENAME = "Vishal_BG_Fit_Report.pdf";

export function fitCounts(result: MatchResult): string {
  return FIT_ORDER.map((l) => `${result.counts[l]} ${FIT_LABEL[l].toLowerCase()}`).join(" · ");
}

export function reportRequest(result: MatchResult) {
  return {
    mode: result.mode,
    requirements: result.results.map((r) => ({
      skill: r.requirement.slice(0, 60),
      importance: r.importance,
    })),
  };
}
