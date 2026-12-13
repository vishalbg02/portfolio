import type { Metadata } from "next";
import { releases } from "@/content/changelog";
import { JsonLd } from "@/components/seo/JsonLd";
import { SectionHeader } from "@/components/ui/SectionHeader";
import { PageSlide } from "@/components/transitions/PageSlide";
import { pageJsonLd } from "@/lib/seo/jsonld";
import { pageMetadata } from "@/lib/seo/metadata";
import { formatIsoDate } from "@/lib/utils/format-date";

export const metadata: Metadata = pageMetadata({
  title: "Changelog",
  description:
    "Release notes for this portfolio itself: what changed in each version, from the first release on.",
  path: "/changelog",
});

export default function ChangelogPage() {
  return (
    <PageSlide>
      <div className="container-page py-12 md:py-20">
        <JsonLd
          data={pageJsonLd("Changelog", "/changelog", [
            { name: "Home", path: "/" },
            { name: "Changelog", path: "/changelog" },
          ])}
        />
        <SectionHeader prefix="#" label="Changelog" id="changelog-label" />
        <h1 className="page-title">What&apos;s new</h1>
        <p className="mt-3 max-w-2xl text-[17px] leading-relaxed text-muted">
          Release notes for this site. Each version is a set of changes that shipped together; the dates come
          from the repository&apos;s history.
        </p>
        <ol className="mt-10 space-y-0 border-l border-border">
          {releases.map((r, i) => (
            <li key={r.version} className="relative pb-10 pl-6 last:pb-0">
              <span
                aria-hidden="true"
                className={`absolute top-1.5 -left-[5px] size-[9px] rounded-[2px] ${i === 0 ? "bg-accent" : "border border-border-2 bg-bg"}`}
              />
              <p className="flex flex-wrap items-center gap-x-3 font-mono text-xs text-muted">
                <span className="rounded-sm border border-border px-1.5 py-0.5 text-text">v{r.version}</span>
                <time dateTime={r.date}>{formatIsoDate(r.date)}</time>
              </p>
              <h2 data-since={r.date} className="mt-2 text-xl font-semibold">
                {r.title}
              </h2>
              <ul className="mt-2 max-w-2xl list-disc space-y-1 pl-5 text-muted marker:text-border-2">
                {r.notes.map((n) => (
                  <li key={n}>{n}</li>
                ))}
              </ul>
            </li>
          ))}
        </ol>
      </div>
    </PageSlide>
  );
}
