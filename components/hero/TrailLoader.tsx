"use client";

import dynamic from "next/dynamic";
import { useSyncExternalStore } from "react";
import { useIdle } from "@/lib/hooks/use-idle";

const TrailCanvas = dynamic(() => import("./TrailCanvas"), { ssr: false });

const noSubscription = () => () => {};
const reducedMotion = () => window.matchMedia("(prefers-reduced-motion: reduce)").matches;

/**
 * Mounts the cursor-trail canvas only after the browser is idle, so the server-rendered
 * hero text (the LCP element) is never competing with it. Never mounts under reduced motion.
 */
export function TrailLoader() {
  const idle = useIdle();
  const still = useSyncExternalStore(noSubscription, reducedMotion, () => true);
  return idle && !still ? <TrailCanvas /> : null;
}
