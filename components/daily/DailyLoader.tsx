"use client";

import dynamic from "next/dynamic";

const DailyRoute = dynamic(() => import("./DailyRoute"), {
  ssr: false,
  loading: () => (
    <div className="h-[420px] rounded-card border border-border bg-surface" aria-hidden="true" />
  ),
});

export function DailyLoader() {
  return <DailyRoute />;
}
