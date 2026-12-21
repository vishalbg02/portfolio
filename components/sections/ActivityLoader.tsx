"use client";

import dynamic from "next/dynamic";
import type { ComponentProps } from "react";
import { ActivitySkeleton } from "@/components/ui/IslandSkeletons";
import { useNear } from "@/lib/hooks/use-near";
import type { ActivityPanel as Panel } from "./ActivityPanel";

const load = () => import("./ActivityPanel").then((m) => m.ActivityPanel);
const ActivityPanel = dynamic(load, { ssr: false, loading: () => <ActivitySkeleton /> });

export function ActivityLoader({ summary, ...props }: ComponentProps<typeof Panel> & { summary: string }) {
  const [ref, near] = useNear<HTMLDivElement>("2600px 0px", load);
  return (
    <div ref={ref} data-island="activity" className="island-activity">
      {near ? <ActivityPanel {...props} /> : <ActivitySkeleton summary={summary} />}
    </div>
  );
}
