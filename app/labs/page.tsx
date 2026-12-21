import type { Metadata } from "next";
import Link from "next/link";
import { JsonLd } from "@/components/seo/JsonLd";
import { SectionHeader } from "@/components/ui/SectionHeader";
import { LABS } from "@/lib/labs";
import { pageJsonLd } from "@/lib/seo/jsonld";
import { pageMetadata } from "@/lib/seo/metadata";

export const metadata: Metadata = pageMetadata({
  title: "Labs",
  description: "Small experiments: a generative flow field, a calm palette generator and a regex tester.",
  path: "/labs",
});

const card =
  "group flex h-full flex-col rounded-card border border-border bg-surface p-5 transition-colors hover:border-border-2";

export default function LabsPage() {
  return (
    <div className="container-page py-12 md:py-20">
      <JsonLd
        data={pageJsonLd("Labs", "/labs", [
          { name: "Home", path: "/" },
          { name: "Labs", path: "/labs" },
        ])}
      />
      <SectionHeader prefix="⚗" label="Labs" id="labs-label" />
      <h1 className="page-title">Labs</h1>
      <p className="mt-3 max-w-2xl text-[17px] leading-relaxed text-muted">
        Small experiments that are fun or useful on their own. Each one loads only when you open it, and each
        is exactly that: an experiment.
      </p>
      <ul className="mt-10 grid gap-4 md:grid-cols-3">
        {LABS.map((l) => (
          <li key={l.id}>
            <Link href={`/labs/${l.id}`} className={card}>
              <span className="font-mono text-[11px] tracking-[0.12em] text-muted uppercase">
                Experiment · {l.kind}
              </span>
              <span className="mt-2 text-lg font-semibold text-text group-hover:underline">{l.title}</span>
              <span className="mt-1 text-sm text-muted">{l.blurb}</span>
            </Link>
          </li>
        ))}
        <li>
          <Link href="/wall" className={card}>
            <span className="font-mono text-[11px] tracking-[0.12em] text-muted uppercase">
              Shared · Canvas
            </span>
            <span className="mt-2 text-lg font-semibold text-text group-hover:underline">Pixel wall</span>
            <span className="mt-1 text-sm text-muted">
              Leave one pixel every couple of minutes on a wall everyone shares.
            </span>
          </Link>
        </li>
      </ul>
    </div>
  );
}
