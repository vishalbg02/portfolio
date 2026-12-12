"use client";

import dynamic from "next/dynamic";
import type { ReactNode } from "react";
import { useNear } from "@/lib/hooks/use-near";

const LanSim = dynamic(() => import("./LanSim").then((m) => m.LanSim), { ssr: false });

/**
 * LanSymphony's interactive protocol loads just before its scene comes near; until then (and without JS) the
 * server-drawn discovery illustration (`children`) stands in, at the same size.
 */
export function LanSimLoader({ children }: { children: ReactNode }) {
  const [ref, near] = useNear<HTMLDivElement>("1200px 0px");
  return (
    <div ref={ref} className="relative size-full">
      {near ? <LanSim /> : children}
    </div>
  );
}
