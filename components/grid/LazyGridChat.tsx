"use client";

import dynamic from "next/dynamic";
import { useNear } from "@/lib/hooks/use-near";
import { GridFace } from "./GridFace";

function ChatSkeleton() {
  return (
    <div
      role="status"
      className="flex h-[700px] flex-col rounded-card border border-border bg-surface sm:h-[658px] pointer-coarse:h-[765px] sm:pointer-coarse:h-[711px]"
    >
      <div className="flex items-center gap-3 border-b border-border px-4 py-3">
        <GridFace state="thinking" size={36} />
        <div>
          <p className="font-mono text-sm text-text">GRID</p>
          <p className="font-mono text-[11px] text-muted">warming up</p>
        </div>
      </div>
      <noscript>
        <p className="p-4 text-sm text-muted">
          GRID needs JavaScript. The rest of this site works without it.
        </p>
      </noscript>
      <div aria-hidden="true" className="flex flex-1 flex-col gap-3 p-4">
        <div className="skel-shimmer h-16 w-[78%] rounded-card" />
        <div className="skel-shimmer ml-auto h-9 w-[46%] rounded-card" />
        <div className="skel-shimmer h-24 w-[84%] rounded-card" />
        <div className="mt-auto flex flex-wrap gap-2">
          <span className="skel-shimmer h-8 w-36 rounded-pill" />
          <span className="skel-shimmer h-8 w-28 rounded-pill" />
          <span className="skel-shimmer h-8 w-40 rounded-pill" />
        </div>
      </div>
      <div aria-hidden="true" className="border-t border-border p-3">
        <div className="flex h-12 items-center rounded-sm border border-border bg-bg px-3 text-sm text-muted">
          Ask anything about Vishal
        </div>
      </div>
    </div>
  );
}

const loadChat = () => import("./GridChat").then((m) => m.GridChat);
const GridChat = dynamic(loadChat, {
  ssr: false,
  loading: () => <ChatSkeleton />,
});
const MeetGridLive = dynamic(() => import("./stage/MeetGridLive").then((m) => m.MeetGridLive), {
  ssr: false,
});

export function LazyGridChat() {
  const [ref, visible] = useNear<HTMLDivElement>("1400px 0px", loadChat);

  return (
    <div ref={ref}>
      {visible ? (
        <>
          <GridChat variant="inline" />
          <MeetGridLive />
        </>
      ) : (
        <ChatSkeleton />
      )}
    </div>
  );
}
