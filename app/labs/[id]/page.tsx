import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { LabLoader } from "@/components/labs/LabLoader";
import { JsonLd } from "@/components/seo/JsonLd";
import { Chip } from "@/components/ui/Chip";
import { LABS, isLabId } from "@/lib/labs";
import { pageJsonLd } from "@/lib/seo/jsonld";
import { pageMetadata } from "@/lib/seo/metadata";

export const dynamicParams = false;

export function generateStaticParams() {
  return LABS.map((l) => ({ id: l.id }));
}

export async function generateMetadata({ params }: PageProps<"/labs/[id]">): Promise<Metadata> {
  const { id } = await params;
  const lab = LABS.find((l) => l.id === id);
  if (!lab) return {};
  return pageMetadata({ title: `${lab.title} · Labs`, description: lab.blurb, path: `/labs/${lab.id}` });
}

export default async function LabPage({ params }: PageProps<"/labs/[id]">) {
  const { id } = await params;
  if (!isLabId(id)) notFound();
  const lab = LABS.find((l) => l.id === id)!;
  return (
    <div className="container-page py-10 md:py-16">
      <JsonLd
        data={pageJsonLd(lab.title, `/labs/${lab.id}`, [
          { name: "Home", path: "/" },
          { name: "Labs", path: "/labs" },
          { name: lab.title, path: `/labs/${lab.id}` },
        ])}
      />
      <Link href="/labs" className="tap-slop font-mono text-sm text-muted transition-colors hover:text-text">
        ← Labs
      </Link>
      <div className="mt-6 flex flex-wrap items-center gap-3">
        <h1 className="page-title">{lab.title}</h1>
        <Chip className="border-warning text-warning">Experiment</Chip>
      </div>
      <p className="mt-3 max-w-2xl text-[17px] leading-relaxed text-muted">{lab.blurb}</p>
      <div className="mt-8">
        <LabLoader id={lab.id} />
      </div>
      <noscript>
        <p className="mt-4 text-sm text-muted">This experiment needs JavaScript.</p>
      </noscript>
    </div>
  );
}
