"use client";

import { useEffect, useId, useState } from "react";
import { track } from "@/lib/analytics";
import type { BoardEntry, BoardResponse } from "@/lib/arcade/board-shared";
import { formatScore, type GameId } from "@/lib/arcade/games";
import { ANONYMOUS, NICK_MAX, checkNickname } from "@/lib/arcade/nickname";
import { field, label, primary } from "./styles";

type Load =
  { state: "loading" } | { state: "off" } | { state: "error" } | { state: "ready"; entries: BoardEntry[] };

export default function Board({ id, score, ms }: { id: GameId; score: number; ms: number }) {
  const [load, setLoad] = useState<Load>({ state: "loading" });
  const [nick, setNick] = useState("");
  const [problem, setProblem] = useState<string | null>(null);
  const [sent, setSent] = useState<"idle" | "sending" | "done">("idle");
  const [mine, setMine] = useState<string | null>(null);
  const inputId = useId();
  const noteId = useId();

  useEffect(() => {
    let alive = true;
    fetch(`/api/arcade/scores?game=${id}`, { cache: "no-store" })
      .then((r) =>
        r.ok ? (r.json() as Promise<BoardResponse>) : Promise.reject(new Error(String(r.status))),
      )
      .then((b) => alive && setLoad(b.enabled ? { state: "ready", entries: b.entries } : { state: "off" }))
      .catch(() => alive && setLoad({ state: "error" }));
    return () => {
      alive = false;
    };
  }, [id]);

  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    const check = checkNickname(nick);
    if (!check.ok) return setProblem(check.reason);
    setProblem(null);
    setSent("sending");
    try {
      const res = await fetch("/api/arcade/scores", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ game: id, score, ms, nick: check.nick === ANONYMOUS ? "" : check.nick }),
      });
      const body = (await res.json()) as {
        ok?: boolean;
        entries?: BoardEntry[];
        reason?: string;
        error?: string;
      };
      if (!res.ok || !body.ok) {
        setSent("idle");
        return setProblem(
          body.reason ??
            (body.error === "rate_limited"
              ? "That's a lot of scores. Try again in a while."
              : body.error === "implausible"
                ? "That score doesn't fit the board's rules, so it wasn't added."
                : "Couldn't add it right now."),
        );
      }
      setMine(check.nick);
      setLoad({ state: "ready", entries: body.entries ?? [] });
      setSent("done");
      track("score_submit", { game: id });
    } catch {
      setSent("idle");
      setProblem("Couldn't reach the board. Your score is still saved in this browser.");
    }
  };

  return (
    <section aria-label="Global board" className="rounded-card border border-border p-4" data-board="">
      {load.state === "loading" ? (
        <p role="status" className="font-mono text-xs text-muted">
          Loading the board…
        </p>
      ) : load.state === "off" ? (
        <p className="text-sm text-muted">
          The global board isn&apos;t switched on here. Your scores are kept in this browser.
        </p>
      ) : load.state === "error" ? (
        <p className="text-sm text-muted">
          Couldn&apos;t load the board. Your scores are kept in this browser.
        </p>
      ) : (
        <>
          {load.entries.length === 0 ? (
            <p className="text-sm text-muted">No scores yet. Be the first.</p>
          ) : (
            <ol className="space-y-1 font-mono text-sm">
              {load.entries.map((e, i) => (
                <li
                  key={`${e.nick}-${e.score}-${i}`}
                  className="flex justify-between gap-3"
                  data-mine={mine !== null && e.nick === mine && e.score === score ? "" : undefined}
                >
                  <span className="text-muted">
                    {String(i + 1).padStart(2, " ")}. <span className="text-text">{e.nick}</span>
                  </span>
                  <span className="text-text font-tabular">{formatScore(id, e.score)}</span>
                </li>
              ))}
            </ol>
          )}
          {score > 0 && sent !== "done" ? (
            <form onSubmit={submit} className="mt-4 border-t border-border pt-4" aria-describedby={noteId}>
              <label htmlFor={inputId} className={label}>
                Nickname (optional)
              </label>
              <div className="flex flex-wrap gap-2">
                <input
                  id={inputId}
                  value={nick}
                  onChange={(e) => setNick(e.target.value)}
                  maxLength={NICK_MAX}
                  autoComplete="off"
                  spellCheck={false}
                  placeholder={ANONYMOUS}
                  aria-invalid={problem ? true : undefined}
                  className={`${field} max-w-[14rem]`}
                />
                <button
                  type="submit"
                  className={primary}
                  disabled={sent === "sending"}
                  aria-busy={sent === "sending"}
                >
                  Add my score
                </button>
              </div>
              <p id={noteId} className="mt-2 text-xs text-muted">
                Only this nickname and your score are stored, for up to 180 days. No account, email or
                location.
              </p>
              {problem ? (
                <p role="alert" className="mt-2 text-sm text-danger">
                  {problem}
                </p>
              ) : null}
            </form>
          ) : null}
          {sent === "done" ? (
            <p role="status" className="mt-3 text-sm text-text">
              Added. Nice run.
            </p>
          ) : null}
        </>
      )}
    </section>
  );
}
