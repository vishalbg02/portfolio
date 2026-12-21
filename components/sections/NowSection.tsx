import Link from "next/link";
import { SectionHeader } from "@/components/ui/SectionHeader";
import { now } from "@/content/now";
import { formatIsoDate } from "@/lib/utils/format-date";
import { Shard } from "@/components/collection/Shard";

export const NOW_ROWS = [
  { key: "building", label: "Building", glyph: "▸" },
  { key: "learning", label: "Learning", glyph: "◆" },
  { key: "lookingFor", label: "Looking for", glyph: "→" },
] as const;

export function NowSection() {
  const rows = NOW_ROWS.flatMap((r) => (now[r.key] ? [{ ...r, text: now[r.key] }] : []));
  if (rows.length === 0) return null;
  return (
    <section id="now" data-scene="now" aria-labelledby="now-label" className="container-page section-y">
      <SectionHeader prefix="~" label="Now" id="now-label" ask="What is Vishal doing right now?" />
      <div className="flex flex-wrap items-baseline justify-between gap-x-6 gap-y-2">
        <h2 className="text-3xl font-semibold md:text-4xl">What I&apos;m doing now</h2>
        <p className="font-mono text-xs text-muted">
          Updated <time dateTime={now.updatedAt}>{formatIsoDate(now.updatedAt)}</time>
          <Shard id="now" className="-my-2 ml-1" />
          <span aria-hidden="true"> · </span>
          <Link
            href="/now"
            className="inline-flex min-h-6 items-center text-link underline-offset-4 hover:underline pointer-coarse:min-h-11"
          >
            The full /now page
          </Link>
        </p>
      </div>
      <dl className="mt-8 grid gap-3 md:grid-cols-3">
        {rows.map((r) => (
          <div key={r.key} data-now={r.key} className="rounded-card border border-border bg-surface p-5">
            <dt className="flex items-center gap-2 font-mono text-xs tracking-[0.12em] text-muted uppercase">
              <span aria-hidden="true" className="text-accent">
                {r.glyph}
              </span>
              {r.label}
            </dt>
            <dd className="mt-3 text-[15px] leading-relaxed text-text">{r.text}</dd>
          </div>
        ))}
      </dl>
    </section>
  );
}
