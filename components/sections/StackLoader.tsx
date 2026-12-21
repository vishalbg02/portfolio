"use client";

import dynamic from "next/dynamic";
import type { ComponentProps } from "react";
import { StackSkeleton } from "@/components/ui/IslandSkeletons";
import { useNear } from "@/lib/hooks/use-near";
import type { StackExplorer as Explorer } from "./StackExplorer";

const load = () => import("./StackExplorer").then((m) => m.StackExplorer);
const StackExplorer = dynamic(load, { ssr: false, loading: () => <StackSkeleton /> });

export function StackLoader(props: ComponentProps<typeof Explorer>) {
  const [ref, near] = useNear<HTMLDivElement>("2600px 0px", load);
  return (
    <div ref={ref} data-island="stack" className="island-stack">
      {near ? <StackExplorer {...props} /> : <StackSkeleton />}
    </div>
  );
}
