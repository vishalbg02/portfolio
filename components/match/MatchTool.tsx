"use client";

import Link from "next/link";
import { useId, useState } from "react";
import { Button } from "@/components/ui/Button";
import { track } from "@/lib/analytics";
import { copyText } from "@/lib/clipboard";
import { LIMITS } from "@/lib/ai/limits";
import { toMarkdown } from "@/lib/match/markdown";
import { FIT_LABEL, REPORT_FILENAME, reportRequest } from "@/lib/match/report";
import type { MatchItem, MatchLevel, MatchResult } from "@/lib/match/types";
import { toast } from "@/lib/toast";
import { cn } from "@/lib/utils/cn";
import { SAMPLE_JD } from "./sample-jd";

const STATE: Record<MatchLevel, string> = {
  strong: "border-accent text-accent",
  partial: "border-border-2 text-muted",
  gap: "border-danger text-danger",
};

function StateIcon({ level }: { level: MatchLevel }) {
  return (
    <svg width="10" height="10" viewBox="0 0 10 10" aria-hidden="true" className="shrink-0">
      {level === "strong" ? (
        <path d="M1.5 5.2 4 7.6 8.5 2.4" fill="none" stroke="currentColor" strokeWidth="1.6" />
      ) : level === "partial" ? (
        <>
          <circle cx="5" cy="5" r="3.6" fill="none" stroke="currentColor" strokeWidth="1.3" />
          <path d="M5 1.4a3.6 3.6 0 0 1 0 7.2z" fill="currentColor" />
        </>
      ) : (
        <path d="m2 2 6 6M8 2 2 8" stroke="currentColor" strokeWidth="1.6" />
      )}
    </svg>
  );
}

const ERRORS: Record<string, string> = {
  jd_too_short: "That's too short to be a job description — paste the whole posting.",
  jd_too_long: `Please keep it under ${LIMITS.jdInputChars.toLocaleString("en-US")} characters.`,
  rate_limited: "You've run the matcher a few times already — please try again in a few minutes.",
};

function Row({ item, i }: { item: MatchItem; i: number }) {
  const [first, ...more] = item.evidence;
  return (
    <li
      data-fit={item.match}
      style={{ ["--i" as string]: i }}
      className="fit-row grid gap-x-3 gap-y-2 px-3 py-3 @[18rem]:grid-cols-[minmax(0,2fr)_minmax(0,3fr)]"
    >
      <div className="min-w-0">
        <span
          className={cn(
            "inline-flex h-6 items-center gap-1.5 rounded-pill border px-2.5 font-mono text-xs",
            STATE[item.match],
          )}
        >
          <StateIcon level={item.match} />
          {FIT_LABEL[item.match]}
        </span>
        <p className="mt-1.5 font-medium text-text">{item.requirement}</p>
        <p className="font-mono text-[11px] text-muted">{item.importance} priority</p>
      </div>
      <div className="min-w-0 text-sm">
        {first ? (
          <>
            <p className="line-clamp-4 text-muted @[34rem]:line-clamp-none">“{first.text}”</p>
            <Link
              href={first.sourceUrl}
              className="mt-0.5 inline-block text-xs text-link underline underline-offset-2"
            >
              {first.title}
            </Link>
            {more.length > 0 ? (
              <details className="group mt-1.5">
                <summary className="inline-flex cursor-pointer list-none items-center gap-1.5 rounded-sm font-mono text-xs text-link select-none [&::-webkit-details-marker]:hidden">
                  <span aria-hidden="true" className="transition-transform group-open:rotate-90">
                    ›
                  </span>
                  More evidence ({more.length})
                </summary>
                <ul className="mt-2 space-y-2 border-l border-border pl-4">
                  {more.map((e, j) => (
                    <li key={j} className="text-muted">
                      “{e.text}”{" "}
                      <Link
                        href={e.sourceUrl}
                        className="whitespace-nowrap text-link underline underline-offset-2"
                      >
                        {e.title}
                      </Link>
                    </li>
                  ))}
                </ul>
              </details>
            ) : null}
          </>
        ) : (
          <p className="text-muted">Nothing on this portfolio covers it, so it is shown as missing.</p>
        )}
      </div>
    </li>
  );
}

async function downloadReport(result: MatchResult) {
  try {
    const res = await fetch("/api/match/report", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(reportRequest(result)),
    });
    if (!res.ok) {
      toast.error(
        res.status === 429
          ? "Too many reports just now. Try again in a few minutes."
          : "Couldn't build the PDF",
      );
      return;
    }
    const url = URL.createObjectURL(await res.blob());
    const a = document.createElement("a");
    a.href = url;
    a.download = REPORT_FILENAME;
    a.click();
    window.setTimeout(() => URL.revokeObjectURL(url), 1000);
    track("fit_report_pdf");
  } catch {
    toast.error("Couldn't reach the server");
  }
}

/** The result of a match: summary, counts, each requirement with its evidence, and a Markdown copy button. Shared with GRID's chat. */
export function MatchResultView({ result }: { result: MatchResult }) {
  return (
    <section aria-label="Match result" className="space-y-4">
      <div className="rounded-sm border border-border bg-bg p-4">
        <p className="text-text">{result.summary}</p>
        <p className="mt-2 flex flex-wrap gap-x-4 gap-y-1 font-mono text-xs text-muted">
          <span className="text-accent">{result.counts.strong} matched</span>
          <span>{result.counts.partial} partial</span>
          <span className="text-danger">{result.counts.gap} missing</span>
          <span>· {result.mode === "ai" ? "AI-assisted extraction" : "keyword extraction"}</span>
        </p>
      </div>
      {result.results.length > 0 ? (
        <div className="@container overflow-hidden rounded-sm border border-border">
          <p
            aria-hidden="true"
            className="hidden border-b border-border px-3 py-2 font-mono text-[10px] tracking-[0.1em] text-muted uppercase @[18rem]:grid @[18rem]:grid-cols-[minmax(0,2fr)_minmax(0,3fr)] @[18rem]:gap-x-3"
          >
            <span>Requirement</span>
            <span>Evidence</span>
          </p>
          <ul className="divide-y divide-border">
            {result.results.map((r, i) => (
              <Row key={r.requirement} item={r} i={i} />
            ))}
          </ul>
        </div>
      ) : null}
      <div className="flex flex-wrap items-center gap-3">
        <Button
          variant="outline"
          size="sm"
          onClick={async () => {
            if (await copyText(toMarkdown(result, window.location.origin))) toast.success("Markdown copied");
            else toast.error("Couldn't copy");
          }}
        >
          Copy as Markdown
        </Button>
        {result.results.length > 0 ? (
          <Button variant="outline" size="sm" onClick={() => void downloadReport(result)}>
            Download PDF
          </Button>
        ) : null}
        <p className="text-xs text-muted">
          Missing is shown as missing. Matching uses only what&apos;s written on this site.
        </p>
      </div>
    </section>
  );
}

/**
 * Paste a job description → which requirements Vishal's portfolio supports, with evidence. Honest by
 * construction: grading is literal evidence matching on the server, so gaps are shown as gaps.
 */
export function MatchTool() {
  const id = useId();
  const [jd, setJd] = useState("");
  const [busy, setBusy] = useState(false);
  const [result, setResult] = useState<MatchResult | null>(null);
  const [error, setError] = useState("");

  const run = async () => {
    if (busy) return;
    setBusy(true);
    setError("");
    try {
      const res = await fetch("/api/match", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ jd }),
      });
      const body = (await res.json().catch(() => ({}))) as MatchResult & { error?: string };
      if (!res.ok) {
        setResult(null);
        setError(ERRORS[body.error ?? ""] ?? "Something went wrong while matching. Please try again.");
        return;
      }
      setResult(body);
      track("jd_match_run", { mode: body.mode });
    } catch {
      setResult(null);
      setError("Couldn't reach the server. Check your connection and try again.");
    } finally {
      setBusy(false);
    }
  };

  const tooLong = jd.length > LIMITS.jdInputChars;

  return (
    <div className="rounded-card border border-border bg-surface p-4 sm:p-6">
      <label htmlFor={`${id}-jd`} className="text-sm font-medium text-text">
        Paste a job description
      </label>
      <textarea
        id={`${id}-jd`}
        value={jd}
        onChange={(e) => setJd(e.target.value)}
        rows={8}
        placeholder="Paste the requirements section (or the whole posting) here…"
        aria-describedby={`${id}-count`}
        className="mt-2 w-full resize-y rounded-sm border border-border bg-bg px-3 py-2.5 text-[15px] text-text placeholder:text-muted hover:border-border-2 focus:border-accent focus:outline-none"
      />
      <div className="mt-2 flex flex-wrap items-center gap-3">
        <Button
          variant="solid"
          onClick={() => void run()}
          disabled={busy || jd.trim().length < 40 || tooLong}
        >
          {busy ? "Matching…" : "Match"}
        </Button>
        <Button variant="ghost" onClick={() => setJd(SAMPLE_JD)} disabled={busy}>
          Try an example
        </Button>
        {result || jd ? (
          <Button
            variant="ghost"
            onClick={() => {
              setJd("");
              setResult(null);
              setError("");
            }}
          >
            Clear
          </Button>
        ) : null}
        <p
          id={`${id}-count`}
          className={cn("ml-auto font-mono text-xs", tooLong ? "text-danger" : "text-muted")}
        >
          {jd.length.toLocaleString("en-US")} / {LIMITS.jdInputChars.toLocaleString("en-US")}
        </p>
      </div>

      <div aria-live="polite" className="mt-5">
        {error ? (
          <p role="alert" className="text-sm text-danger">
            {error}
          </p>
        ) : null}
        {result ? <MatchResultView result={result} /> : null}
      </div>
    </div>
  );
}
