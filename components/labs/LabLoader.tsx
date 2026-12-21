"use client";

import dynamic from "next/dynamic";
import type { LabId } from "@/lib/labs";

const placeholder = () => (
  <div className="h-[60vh] min-h-80 rounded-card border border-border bg-surface" aria-hidden="true" />
);

const LABS = {
  flow: dynamic(() => import("./FlowField"), { ssr: false, loading: placeholder }),
  palette: dynamic(() => import("./PaletteLab"), { ssr: false, loading: placeholder }),
  regex: dynamic(() => import("./RegexLab"), { ssr: false, loading: placeholder }),
};

export function LabLoader({ id }: { id: LabId }) {
  const Lab = LABS[id];
  return <Lab />;
}
