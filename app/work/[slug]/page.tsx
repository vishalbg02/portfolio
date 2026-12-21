import { NAV_BACK, NAV_FORWARD, PageSlide } from "@/components/transitions/PageSlide";
import { ContactNudge } from "@/components/contact/ContactNudge";
import type { Metadata } from "next";
import Link from "next/link";
import { MetricList } from "@/components/work/MetricList";
import { ViewTransition } from "react";
import { notFound } from "next/navigation";
import { compileMDX } from "next-mdx-remote/rsc";
import { profile } from "@/content/profile";
import { ButtonLink } from "@/components/ui/Button";
import { Chip } from "@/components/ui/Chip";
import { getMdxComponents } from "@/components/mdx/components";
import { identityBg } from "@/components/work/identity";
import { ProjectStatus } from "@/components/work/ProjectStatus";
import { StoreQR } from "@/components/work/StoreQR";
import { Gallery } from "@/components/work/stage/Gallery";
import { SceneHero } from "@/components/work/stage/SceneHero";
import { getAdjacentProjects, getAllCaseStudySlugs, getCaseStudy } from "@/lib/content/work";
import { AskProject } from "@/components/case/AskProject";
import { CaseToc } from "@/components/case/CaseToc";
import { RailShell } from "@/components/case/RailShell";
import { ReadingProgress } from "@/components/case/ReadingProgress";
import { extractHeadings } from "@/lib/content/headings";
import { JsonLd } from "@/components/seo/JsonLd";
import { projectJsonLd } from "@/lib/seo/jsonld";
import { pageMetadata } from "@/lib/seo/metadata";
import { cn } from "@/lib/utils/cn";

export function generateStaticParams() {
  return getAllCaseStudySlugs().map((slug) => ({ slug }));
}

export async function generateMetadata({ params }: PageProps<"/work/[slug]">): Promise<Metadata> {
  const { slug } = await params;
  const study = await getCaseStudy(slug);
  const project = profile.projects.find((p) => p.slug === slug);
  if (!study || !project) return {};
  return pageMetadata({
    title: `${project.name} — case study`,
    description: study.frontmatter.description,
    path: `/work/${slug}`,
  });
}

function Glance({ label, children }: { label: string; children: React.ReactNode }) {
  return (
    <div className="min-w-0 p-4 md:p-5">
      <dt className="font-mono text-[11px] tracking-[0.12em] text-muted uppercase">{label}</dt>
      <dd className="mt-1.5 text-sm text-text">{children}</dd>
    </div>
  );
}

export default async function CaseStudyPage({ params }: PageProps<"/work/[slug]">) {
  const { slug } = await params;
  const [study, project] = [await getCaseStudy(slug), profile.projects.find((p) => p.slug === slug)];
  const adjacent = getAdjacentProjects(slug);
  if (!study || !project || !adjacent) notFound();

  const { content } = await compileMDX({
    source: study.body,
    components: getMdxComponents(project.slug),
    options: { blockJS: true },
  });

  const headings = extractHeadings(study.body);
  const { glance } = study.frontmatter;
  const stackShown = project.stack.slice(0, 4);
  const stackExtra = project.stack.length - stackShown.length;

  return (
    <PageSlide>
      <article id="case-article" className="container-page py-10 md:py-16">
        <ReadingProgress targetId="case-article" />
        <JsonLd data={projectJsonLd(project, study.frontmatter.description)} />
        <Link
          href="/work"
          transitionTypes={NAV_BACK}
          className="tap-slop font-mono text-sm text-muted transition-colors hover:text-text"
        >
          <span aria-hidden="true">←</span> All work
        </Link>

        <header className="mt-8 grid grid-cols-[minmax(0,1fr)] gap-10 lg:grid-cols-[minmax(0,1fr)_minmax(0,420px)] lg:items-center">
          <div>
            <p className="flex items-center gap-2 font-mono text-xs text-muted">
              <span aria-hidden="true" className={cn("size-2.5 rounded-pill", identityBg[project.slug])} />
              {project.type}
              {project.period ? <span> · {project.period}</span> : null}
            </p>
            <h1 className="page-title mt-3">
              <ViewTransition name={`title-${project.slug}`} share="morph" default="none">
                <span className="inline-block">{project.name}</span>
              </ViewTransition>
            </h1>
            <p className="mt-3 max-w-xl text-lg text-muted md:text-xl">{project.tagline}</p>

            <div className="mt-6 flex flex-wrap items-center gap-3">
              <ProjectStatus project={project} />
              {project.live ? (
                <ButtonLink href={project.live} external variant="solid" size="sm">
                  Live site <span aria-hidden="true">↗</span>
                </ButtonLink>
              ) : null}
              {project.repo ? (
                <ButtonLink href={project.repo} external variant="ghost" size="sm">
                  Code <span aria-hidden="true">↗</span>
                </ButtonLink>
              ) : null}
            </div>
            {project.store ? (
              <div className="mt-5">
                <StoreQR url={project.store} name={project.name} />
              </div>
            ) : null}

            <ul className="mt-6 flex flex-wrap gap-1.5" aria-label="Stack">
              {project.stack.map((s) => (
                <li key={s}>
                  <Chip>{s}</Chip>
                </li>
              ))}
            </ul>
          </div>
          <SceneHero project={project} priority />
        </header>

        <dl className="mt-10 grid overflow-hidden rounded-card border border-border bg-surface min-[1100px]:hidden sm:grid-cols-2 lg:grid-cols-4 [&>div]:border-border lg:[&>div]:border-t-0 [&>div:not(:first-child)]:border-t lg:[&>div:not(:first-child)]:border-l sm:[&>div:nth-child(2)]:border-t-0 sm:[&>div:nth-child(even)]:border-l">
          <Glance label="Role">{glance.role}</Glance>
          <Glance label="Platform">{glance.platform}</Glance>
          <Glance label="Stack">
            {stackShown.join(" · ")}
            {stackExtra > 0 ? <span className="text-muted"> +{stackExtra}</span> : null}
          </Glance>
          <Glance label="Status">{glance.status}</Glance>
        </dl>

        <MetricList
          metrics={project.metrics}
          className="mt-4 rounded-card border border-border bg-surface p-4 lg:grid-cols-4"
        />

        <Gallery project={project} />

        <div className="case-grid mt-14 min-[1100px]:grid min-[1100px]:grid-cols-[minmax(0,720px)_minmax(0,1fr)] min-[1100px]:gap-14">
          <div className="max-w-4xl min-w-0 min-[1100px]:max-w-none">{content}</div>

          <RailShell>
            <CaseToc headings={headings} />
            <dl className="divide-y divide-border rounded-card border border-border bg-surface">
              {[
                ["Role", glance.role],
                ["Platform", glance.platform],
                ["Stack", `${stackShown.join(" · ")}${stackExtra > 0 ? ` +${stackExtra}` : ""}`],
                ["Status", glance.status],
              ].map(([label, value]) => (
                <div key={label} className="p-3.5">
                  <dt className="font-mono text-[11px] tracking-[0.12em] text-muted uppercase">{label}</dt>
                  <dd className="mt-1 text-sm text-text">{value}</dd>
                </div>
              ))}
            </dl>
            <ProjectStatus project={project} />
            <AskProject slug={project.slug} name={project.name} />
          </RailShell>
        </div>

        <div className="mt-10 min-[1100px]:hidden">
          <AskProject slug={project.slug} name={project.name} />
        </div>

        <ContactNudge
          className="mt-16"
          line={`Building something like ${project.name}, or want to know how it was made? I'd be glad to talk.`}
          detail={{ topic: "hiring" }}
          share
        />

        <nav
          aria-label="More projects"
          className="mt-12 grid gap-4 border-t border-border pt-10 sm:grid-cols-2"
        >
          {[
            { dir: "Previous", p: adjacent.prev, align: "text-left" },
            { dir: "Next", p: adjacent.next, align: "sm:text-right" },
          ].map(({ dir, p, align }) => (
            <Link
              key={dir}
              href={`/work/${p.slug}`}
              transitionTypes={dir === "Next" ? NAV_FORWARD : NAV_BACK}
              className={cn(
                "group rounded-card border border-border bg-surface p-5 transition-[border-color,transform] duration-200 hover:-translate-y-0.5 hover:border-border-2",
                align,
              )}
            >
              <span className="font-mono text-xs text-muted">
                {dir === "Previous" ? "← " : ""}
                {dir} project{dir === "Next" ? " →" : ""}
              </span>
              <span
                className={cn(
                  "mt-2 flex items-center gap-2 text-lg font-semibold",
                  dir === "Next" && "sm:justify-end",
                )}
              >
                <span aria-hidden="true" className={cn("size-2.5 rounded-pill", identityBg[p.slug])} />
                {p.name}
              </span>
              <span className="mt-1 block text-sm text-muted">{p.tagline}</span>
            </Link>
          ))}
        </nav>
      </article>
    </PageSlide>
  );
}
