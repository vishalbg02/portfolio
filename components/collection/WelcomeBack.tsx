"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import { sinceLast, sinceLine, type Pulse, type Since } from "@/lib/pulse";
import { ago, type Place } from "@/lib/visits";
import { nowMs } from "@/lib/utils/now";

const LINGER_MS = 20_000;

export default function WelcomeBack({
  previous,
  place,
  onClose,
}: {
  previous: number;
  place: Place | null;
  onClose: () => void;
}) {
  const [since, setSince] = useState<Since | null>(null);
  const [ready, setReady] = useState(false);

  useEffect(() => {
    const ctrl = new AbortController();
    fetch("/api/pulse", { signal: ctrl.signal })
      .then((r) => (r.ok ? (r.json() as Promise<Pulse>) : null))
      .then((p) => {
        if (p) setSince(sinceLast(p, previous));
      })
      .catch(() => null)
      .finally(() => setReady(true));
    return () => ctrl.abort();
  }, [previous]);

  useEffect(() => {
    if (!ready) return;
    const t = window.setTimeout(onClose, LINGER_MS);
    return () => window.clearTimeout(t);
  }, [ready, onClose]);

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") onClose();
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [onClose]);

  if (!ready) return null;
  const line = since ? sinceLine(since) : null;
  const post = since?.posts[0];
  const release = since?.releases[0];

  return (
    <aside
      role="status"
      aria-label="Welcome back"
      data-testid="welcome-back"
      className="welcome-in fixed bottom-4 left-4 z-[60] w-[min(360px,calc(100vw-32px))] rounded-card border border-border bg-surface p-4 shadow-none max-md:bottom-[88px]"
    >
      <div className="flex items-start justify-between gap-3">
        <p className="text-sm text-text">
          Welcome back. Your last visit was {ago(previous, nowMs())}.
          {line ? (
            <>
              {" "}
              Since then: <span data-testid="welcome-since">{line}</span>.
            </>
          ) : null}
        </p>
        <button
          type="button"
          aria-label="Dismiss"
          onClick={onClose}
          className="inline-flex size-8 shrink-0 items-center justify-center rounded-sm text-muted hover:text-text pointer-coarse:size-11"
        >
          <svg width="12" height="12" viewBox="0 0 14 14" aria-hidden="true" fill="none">
            <path d="M3 3l8 8M11 3l-8 8" stroke="currentColor" strokeWidth="1.5" />
          </svg>
        </button>
      </div>
      <div className="mt-3 flex flex-wrap gap-2 font-mono text-xs">
        {place ? (
          <Link href={place.path} onClick={onClose} className="welcome-link">
            Continue: {place.title}
          </Link>
        ) : null}
        {post ? (
          <Link href={`/log/${post.slug}`} onClick={onClose} className="welcome-link">
            New post: {post.title}
          </Link>
        ) : null}
        {release ? (
          <Link href="/changelog" onClick={onClose} className="welcome-link">
            What&apos;s new in v{release.version}
          </Link>
        ) : null}
        <Link href="/daily" onClick={onClose} className="welcome-link">
          Today&apos;s daily route
        </Link>
      </div>
    </aside>
  );
}
