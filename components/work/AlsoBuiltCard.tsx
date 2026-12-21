import { Chip } from "@/components/ui/Chip";
import type { AlsoBuilt } from "@/lib/content/profile-schema";
import { cn } from "@/lib/utils/cn";
import { MetricList } from "./MetricList";

const action =
  "relative z-10 inline-flex items-center gap-1 rounded-sm font-mono text-sm text-link underline-offset-4 hover:underline pointer-coarse:min-h-11";

export function AlsoBuiltCard({
  project,
  headingLevel = "h3",
}: {
  project: AlsoBuilt;
  headingLevel?: "h2" | "h3" | "h4";
}) {
  const Heading = headingLevel;
  return (
    <article
      id={project.slug}
      data-also-built={project.slug}
      className={cn(
        "flex h-full scroll-mt-24 flex-col rounded-card border border-border bg-surface p-5",
        "transition-[border-color] duration-200 ease-out focus-within:border-border-2 hover:border-border-2",
      )}
    >
      <p className="flex flex-wrap items-center gap-x-3 gap-y-1 font-mono text-xs text-muted">
        <span>{project.period}</span>
        {project.badge ? <span className="text-accent">{project.badge}</span> : null}
      </p>
      <Heading className="mt-2 text-lg font-semibold text-text">{project.name}</Heading>
      <p className="mt-1 text-muted">{project.tagline}</p>
      <p className="mt-1 font-mono text-xs text-muted">{project.context}</p>
      <p className="mt-3 text-sm text-text">{project.summary}</p>
      <MetricList metrics={project.metrics} className="mt-4" />
      <ul className="mt-4 flex flex-wrap gap-1.5" aria-label="Stack">
        {project.stack.map((s) => (
          <li key={s}>
            <Chip>{s}</Chip>
          </li>
        ))}
      </ul>
      <div className="mt-auto flex flex-wrap items-center gap-x-5 gap-y-2 pt-5">
        {project.live ? (
          <a
            href={project.live}
            target="_blank"
            rel="noopener noreferrer"
            className={action}
            data-track="project_live_click"
            data-track-project={project.slug}
            data-cursor-label="Try"
          >
            Live <span aria-hidden="true">↗</span>
            <span className="sr-only"> ({project.name}, opens in a new tab)</span>
          </a>
        ) : null}
        <a href={project.repo} target="_blank" rel="noopener noreferrer" className={action}>
          Code <span aria-hidden="true">↗</span>
          <span className="sr-only"> ({project.name} on GitHub, opens in a new tab)</span>
        </a>
      </div>
    </article>
  );
}
