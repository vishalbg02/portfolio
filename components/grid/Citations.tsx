"use client";

import { usePathname, useRouter } from "next/navigation";
import { useState } from "react";
import { track } from "@/lib/analytics";
import type { Source } from "@/lib/ai/protocol";
import { citationOrder, dropClosingQuestion } from "@/lib/ai/sanitize";
import { flashProof, jumpTarget } from "@/lib/proof";
import { cn } from "@/lib/utils/cn";
import { AnswerText } from "./AnswerText";

const clipTitle = (t: string) => (t.length > 42 ? `${t.slice(0, 40)}…` : t);

export function CitedAnswer({
  text: raw,
  sources,
  streaming = false,
  onJump,
}: {
  text: string;
  sources: Source[];
  streaming?: boolean;
  onJump?: () => void;
}) {
  const router = useRouter();
  const pathname = usePathname();
  const [hovered, setHovered] = useState<number | null>(null);
  const [pinned, setPinned] = useState<number | null>(null);
  const hot = hovered ?? pinned;
  const setHot = (n: number | null) => {
    setHovered(n);
    if (n !== null) setPinned(n);
  };
  const text = streaming ? raw : dropClosingQuestion(raw);
  const order = citationOrder(text, sources.length);
  const labels = new Map(order.map((n, i) => [n, i + 1]));
  const cited = order.map((n) => sources[n - 1]!).filter(Boolean);
  const related = cited.length === 0 && !streaming ? sources.slice(0, 2) : [];
  const shown = hot !== null ? sources[hot - 1] : undefined;

  const jump = (src: Source) => {
    const target = jumpTarget(src.url, pathname);
    track("proof_jump", { kind: target.type === "scroll" ? "same_page" : "other_page" });
    onJump?.();
    if (target.type === "scroll") window.setTimeout(() => flashProof(target.id), onJump ? 120 : 0);
    else router.push(target.href);
  };

  const chip = (src: Source, label: number | null) => (
    <button
      key={src.n}
      type="button"
      data-chip={label ?? undefined}
      data-cursor-label="Jump to source"
      aria-describedby={shown === src && src.excerpt ? `cite-${src.n}-${text.length}` : undefined}
      onClick={() => jump(src)}
      onPointerEnter={() => setHot(src.n)}
      onPointerLeave={() => setHot(null)}
      onFocus={() => setHot(src.n)}
      onBlur={() => setHot(null)}
      className={cn(
        "min-h-8 rounded-pill border px-2.5 py-1 text-link transition-colors pointer-coarse:min-h-11",
        hot === src.n ? "border-accent" : "border-border hover:border-border-2",
      )}
    >
      <span className="sr-only">Jump to </span>
      {label !== null ? `[${label}] ` : ""}
      {clipTitle(src.title)}
    </button>
  );

  return (
    <div>
      {text ? (
        <AnswerText
          text={text}
          sources={sources}
          labels={labels}
          streaming={streaming}
          hot={hot}
          onHot={setHot}
          onCite={jump}
        />
      ) : null}
      {cited.length > 0 || related.length > 0 ? (
        <div className="mt-3 font-mono text-[11px] text-muted" data-sources="">
          <p className="flex flex-wrap items-center gap-x-2 gap-y-1.5">
            <span>{cited.length > 0 ? "Sources" : "Related"}</span>
            {cited.length > 0
              ? cited.map((s) => chip(s, labels.get(s.n)!))
              : related.map((s) => chip(s, null))}
          </p>
          {shown?.excerpt ? (
            <blockquote
              id={`cite-${shown.n}-${text.length}`}
              data-passage={labels.get(shown.n) ?? ""}
              className="grid-passage mt-2 border-l-2 border-accent pl-3 font-sans text-[13px] leading-relaxed text-text"
            >
              <span className="block font-mono text-[10px] tracking-[0.1em] text-muted uppercase">
                {labels.has(shown.n) ? `[${labels.get(shown.n)}] ` : ""}
                {shown.title}
              </span>
              {shown.excerpt}
            </blockquote>
          ) : null}
        </div>
      ) : null}
    </div>
  );
}
