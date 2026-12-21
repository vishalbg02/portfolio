import type { Metadata } from "next";
import { InsightsDashboard } from "@/components/insights/InsightsDashboard";

export const metadata: Metadata = {
  title: "GRID insights",
  robots: { index: false, follow: false },
};

export default function GridInsightsPage() {
  return (
    <div className="mx-auto w-full max-w-3xl px-5 py-16 sm:py-24">
      <h1 className="font-mono text-sm tracking-[0.12em] text-muted uppercase">GRID insights</h1>
      <p className="mt-3 text-text">
        Questions visitors chose to share, counted without names, contact details or times. Private: it needs
        the insights key.
      </p>
      <InsightsDashboard />
    </div>
  );
}
