"use client";

import dynamic from "next/dynamic";

const PixelWall = dynamic(() => import("./PixelWall"), {
  ssr: false,
  loading: () => (
    <div className="aspect-[8/5] max-w-3xl rounded-card border border-border bg-surface" aria-hidden="true" />
  ),
});

export function WallLoader() {
  return <PixelWall />;
}
