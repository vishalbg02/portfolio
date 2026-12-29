import { PageSlide } from "@/components/transitions/PageSlide";
import type { Metadata } from "next";
import { profile } from "@/content/profile";
import { SectionHeader } from "@/components/ui/SectionHeader";
import { AlsoBuiltCard } from "@/components/work/AlsoBuiltCard";
import { ProjectCard } from "@/components/work/ProjectCard";
import { WorkFilters, type WorkItem } from "@/components/work/WorkFilters";
import { JsonLd } from "@/components/seo/JsonLd";
import { periodEnd } from "@/lib/content/period";
import { pageJsonLd, projectsItemList } from "@/lib/seo/jsonld";
import { pageMetadata } from "@/lib/seo/metadata";

export const metadata: Metadata = pageMetadata({
  title: "Work",
  description:
    "Everything Vishal B G has built: an MCP server for AI coding assistants, a legal SaaS, NASA fire data on one scale, a workforce app, an offline P2P communicator, a 360° campus tour, and hackathon builds.",
  path: "/work",
});

const searchText = (parts: Array<string | null>) => parts.filter(Boolean).join(" ").toLowerCase();

const techList = () => {
  const count = new Map<string, number>();
  for (const p of [...profile.projects, ...profile.alsoBuilt])
    for (const t of p.stack) count.set(t, (count.get(t) ?? 0) + 1);
  return [...count.entries()]
    .filter(([, n]) => n >= 2)
    .map(([t]) => t)
    .sort((a, b) => a.localeCompare(b));
};

const workItems = (): WorkItem[] => [
  ...profile.projects.map((p) => ({
    key: p.slug,
    tier: "featured" as const,
    tech: p.stack,
    end: periodEnd(p.period),
    search: searchText([p.name, p.tagline, p.type, p.summary, p.badge, ...p.stack]),
  })),
  ...profile.alsoBuilt.map((p) => ({
    key: p.slug,
    tier: "also" as const,
    tech: p.stack,
    end: periodEnd(p.period),
    search: searchText([p.name, p.tagline, p.context, p.summary, p.badge, ...p.stack]),
  })),
];

export default function WorkPage() {
  return (
    <PageSlide>
      <div className="container-page py-12 md:py-20" data-work-index="">
        <JsonLd
          data={pageJsonLd("Work", "/work", [
            { name: "Home", path: "/" },
            { name: "Work", path: "/work" },
          ])}
        />
        <JsonLd data={projectsItemList()} />
        <SectionHeader
          prefix="{ }"
          label="Work"
          id="work-label"
          ask="Which of his projects should I look at first, and why?"
        />
        <h1 className="page-title">Everything ships.</h1>
        <p className="mt-3 max-w-2xl text-lg text-muted">
          {profile.projects.length} featured projects with a case study each, then {profile.alsoBuilt.length}{" "}
          more I&apos;ve built. Open a case study for the architecture and the decisions behind it.
        </p>

        <WorkFilters items={workItems()} techs={techList()} />

        <section data-work-section="" aria-labelledby="featured-label" className="mt-10">
          <h2 id="featured-label" className="font-mono text-sm text-muted">
            Featured
          </h2>
          <ul data-work-list="featured" className="mt-4 grid gap-4 md:grid-cols-2">
            {profile.projects.map((p) => (
              <li key={p.slug} className="min-w-0" data-work-item={p.slug}>
                <ProjectCard project={p} showSummary headingLevel="h3" />
              </li>
            ))}
          </ul>
        </section>

        <section data-work-section="" aria-labelledby="also-label" className="mt-14">
          <h2 id="also-label" className="font-mono text-sm text-muted">
            Also built
          </h2>
          <ul data-work-list="also" className="mt-4 grid gap-4 md:grid-cols-2 lg:grid-cols-3">
            {profile.alsoBuilt.map((p) => (
              <li key={p.slug} className="min-w-0" data-work-item={p.slug}>
                <AlsoBuiltCard project={p} headingLevel="h3" />
              </li>
            ))}
          </ul>
        </section>
      </div>
    </PageSlide>
  );
}
