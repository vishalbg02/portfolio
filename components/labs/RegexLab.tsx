"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import { MAX_PATTERN, MAX_TEXT, runRegex, segments, type RegexResult } from "@/lib/labs/regex";

const TIMEOUT_MS = 600;
const field =
  "w-full rounded-sm border border-border bg-bg px-3 py-2 font-mono text-sm text-text outline-none focus-visible:border-accent";

function makeWorker(): Worker | null {
  try {
    const src = `const run = ${runRegex.toString()};\nself.onmessage = (e) => self.postMessage(run(e.data.p, e.data.f, e.data.t));`;
    return new Worker(URL.createObjectURL(new Blob([src], { type: "text/javascript" })));
  } catch {
    return null;
  }
}

export default function RegexLab() {
  const [pattern, setPattern] = useState("(\\w+)@(\\w+)\\.com");
  const [flags, setFlags] = useState("g");
  const [text, setText] = useState("Write to ada@example.com or grace@navy.com, not to nobody@nowhere.org.");
  const [result, setResult] = useState<RegexResult | { ok: false; error: string } | null>(null);
  const worker = useRef<Worker | null>(null);

  useEffect(() => () => worker.current?.terminate(), []);

  useEffect(() => {
    const t = window.setTimeout(() => {
      worker.current ??= makeWorker();
      const w = worker.current;
      if (!w) return setResult(runRegex(pattern, flags, text));
      const timer = window.setTimeout(() => {
        w.terminate();
        worker.current = null;
        setResult({
          ok: false,
          error: `Stopped after ${TIMEOUT_MS} ms: this pattern backtracks too much on this text.`,
        });
      }, TIMEOUT_MS);
      w.onmessage = (e: MessageEvent<RegexResult>) => {
        window.clearTimeout(timer);
        setResult(e.data);
      };
      w.postMessage({ p: pattern, f: flags, t: text });
    }, 180);
    return () => window.clearTimeout(t);
  }, [pattern, flags, text]);

  const parts = useMemo(() => (result?.ok ? segments(text, result.matches) : null), [result, text]);

  return (
    <div className="grid gap-4">
      <div className="grid gap-3 sm:grid-cols-[1fr_120px]">
        <label className="grid gap-1.5 text-sm">
          <span className="text-muted">Pattern</span>
          <input
            value={pattern}
            maxLength={MAX_PATTERN}
            onChange={(e) => setPattern(e.target.value)}
            spellCheck={false}
            autoCapitalize="off"
            autoComplete="off"
            className={field}
          />
        </label>
        <label className="grid gap-1.5 text-sm">
          <span className="text-muted">Flags</span>
          <input
            value={flags}
            maxLength={8}
            onChange={(e) => setFlags(e.target.value.trim())}
            spellCheck={false}
            autoCapitalize="off"
            className={field}
          />
        </label>
      </div>
      <label className="grid gap-1.5 text-sm">
        <span className="text-muted">Test text</span>
        <textarea
          value={text}
          maxLength={MAX_TEXT}
          onChange={(e) => setText(e.target.value)}
          rows={5}
          spellCheck={false}
          className={field}
        />
      </label>
      <div aria-live="polite" className="text-sm">
        {!result ? null : result.ok ? (
          <p className="text-muted">
            <span className="text-text" data-testid="regex-count">
              {result.matches.length}
            </span>{" "}
            {result.matches.length === 1 ? "match" : "matches"}
            {result.capped ? " (showing the first 500)" : ""}
          </p>
        ) : (
          <p className="text-danger" data-testid="regex-error">
            {result.error}
          </p>
        )}
      </div>
      {parts ? (
        <p className="rounded-card border border-border bg-surface p-4 font-mono text-sm leading-relaxed break-words whitespace-pre-wrap">
          {parts.map((p, i) =>
            p.hit ? (
              <mark
                key={i}
                className="rounded-[2px] bg-accent/25 text-text underline decoration-accent underline-offset-4"
              >
                {p.text}
              </mark>
            ) : (
              <span key={i}>{p.text}</span>
            ),
          )}
        </p>
      ) : null}
      {result?.ok && result.matches.some((m) => m.groups.length) ? (
        <div className="overflow-x-auto">
          <table className="w-full text-left font-mono text-xs">
            <caption className="sr-only">Matches and their groups</caption>
            <thead className="text-muted">
              <tr>
                <th className="py-1.5 pr-4 font-normal">#</th>
                <th className="py-1.5 pr-4 font-normal">Match</th>
                {result.matches[0]!.groups.map((_, i) => (
                  <th key={i} className="py-1.5 pr-4 font-normal">
                    Group {i + 1}
                  </th>
                ))}
              </tr>
            </thead>
            <tbody>
              {result.matches.slice(0, 50).map((m, i) => (
                <tr key={`${m.index}-${i}`} className="border-t border-border">
                  <td className="py-1.5 pr-4 text-muted">{i + 1}</td>
                  <td className="py-1.5 pr-4">{m.text}</td>
                  {m.groups.map((g, j) => (
                    <td key={j} className="py-1.5 pr-4">
                      {g}
                    </td>
                  ))}
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      ) : null}
      <p className="text-xs text-muted">
        Uses your browser&apos;s own JavaScript regular expressions, in a background worker that is stopped if
        a pattern runs for more than {TIMEOUT_MS} ms. Nothing you type leaves this page.
      </p>
    </div>
  );
}
