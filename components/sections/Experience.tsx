import type { CSSProperties, ReactNode } from "react";
import { SectionHeader } from "@/components/ui/SectionHeader";
import { profile } from "@/content/profile";
import { branchName, buildGraph, commitId, educationTag, type GraphRow } from "@/lib/content/history";
import { monogram } from "@/lib/content/monogram";
import { GraphReveal } from "./GraphReveal";
import { Shard } from "@/components/collection/Shard";

type Vars = CSSProperties & Record<`--${string}`, string | number>;

const ACCENT = "var(--accent)";
const BRANCH = "var(--grid-2)";
const MAIN = "var(--border-2)";

/**
 * Experience as a git history. Each role is a branch: a finished one merges into main at its end
 * date and forks off at its start date, an open one is a live head. Education is tagged on main.
 * The graph is decorative; the semantics are an ordered list of roles with their dates, and every
 * line of the graph is derived from content/profile.ts (hashes from the text, lanes from the dates).
 */
export function Experience() {
  const { experience, education } = profile;
  const { rows, lanes } = buildGraph(experience);
  const tagTop = education[0];
  const tagsBelow = education.slice(1);
  const total = rows.length + 1 + tagsBelow.length;
  const delay = (i: number) => `${Math.round((i * 640) / total)}ms`;
  const laneColor = (role: number) => (experience[role]!.current ? ACCENT : BRANCH);

  const rowVars = (i: number): Vars => ({ "--L": lanes, "--d": delay(i), "--i": i });
  const at = (k: number, color: string): Vars => ({ "--k": k, "--c": color });
  // on its lane: placed by --k, and findable by lane (data-k) for the hover effect (components/fx/experience.ts)
  const lane = (k: number, color: string) => ({ style: at(k, color), "data-k": k });

  const gutter = (children: ReactNode) => (
    <div aria-hidden="true" className="git-gutter">
      {children}
    </div>
  );
  const main = (mode?: "head" | "node") => (
    <span
      className="g-at g-line"
      data-from={mode === "head" ? "head" : undefined}
      data-to={mode === "node" ? "node" : undefined}
      {...lane(0, MAIN)}
    />
  );

  const eventRow = (row: GraphRow, i: number) => {
    const color = laneColor(row.role);
    const x = (k: number) => k * 100 + 50;
    // Merge: main → branch, going down. Fork: branch → main, going down.
    const d =
      row.kind === "merge"
        ? `M${x(0)} 20 C${x(0)} 34 ${x(row.lane)} 26 ${x(row.lane)} 40`
        : `M${x(row.lane)} 0 C${x(row.lane)} 14 ${x(0)} 6 ${x(0)} 20`;
    return (
      <li
        key={`${row.kind}-${row.role}`}
        aria-hidden="true"
        className="git-row git-ev g-ev"
        style={rowVars(i)}
      >
        {gutter(
          <>
            {main()}
            {row.through.map((t) => (
              <span key={t.lane} className="g-at g-line" {...lane(t.lane, laneColor(t.role))} />
            ))}
            {row.kind === "open" ? (
              <>
                <span className="g-at g-line" data-from="mid" {...lane(row.lane, color)} />
                <span className="g-at g-node animate-pulse-dot rounded-pill" {...lane(row.lane, color)} />
              </>
            ) : (
              <>
                <svg className="g-curve" viewBox={`0 0 ${lanes * 100} 40`} preserveAspectRatio="none">
                  <path d={d} style={{ stroke: color }} pathLength={1} />
                </svg>
                <span className="g-at g-node" {...lane(0, MAIN)} />
              </>
            )}
          </>,
        )}
      </li>
    );
  };

  const blockRow = (row: GraphRow, i: number) => {
    const job = experience[row.role]!;
    const color = laneColor(row.role);
    const [first, ...rest] = job.points;
    const commit = (text: string) => (
      <li
        key={text}
        data-commit={commitId(text)}
        className="g-commit flex gap-2.5 text-[15px] leading-relaxed text-muted"
        {...lane(row.lane, color)}
      >
        <code className="shrink-0 pt-px font-mono text-xs text-accent">{commitId(text)}</code>
        <span>{text}</span>
      </li>
    );
    return (
      <li
        key={`block-${row.role}`}
        className="git-row"
        style={rowVars(i)}
        data-role={job.role}
        data-period={job.period}
      >
        {gutter(
          <>
            {main()}
            {row.through.map((t) => (
              <span key={t.lane} className="g-at g-line" {...lane(t.lane, laneColor(t.role))} />
            ))}
            <span className="g-at g-line" {...lane(row.lane, color)} />
          </>,
        )}
        <div className="git-body py-4 md:py-5">
          <div className="flex items-start gap-3">
            <span
              aria-hidden="true"
              data-monogram={monogram(job.company)}
              className="inline-flex size-10 shrink-0 items-center justify-center rounded-sm border bg-surface font-mono text-[13px] font-medium text-text px-shadow"
              style={{ borderColor: color }}
            >
              {monogram(job.company)}
            </span>
            <div className="min-w-0">
              <h3 className="text-lg font-semibold text-text">{job.role}</h3>
              <p className="text-muted">{job.company}</p>
            </div>
          </div>
          <p className="mt-1 flex flex-wrap items-center gap-x-2 gap-y-0.5 font-mono text-xs text-muted">
            <span>{job.period}</span>
            {job.current ? <span className="text-accent">current</span> : null}
            <span aria-hidden="true">·</span>
            <code data-branch className="text-muted">
              {branchName(job.company)}
            </code>
          </p>
          <ul className="mt-3 max-w-[68ch] space-y-2.5">{first ? commit(first) : null}</ul>
          {rest.length > 0 ? (
            <details className="exp-details group mt-2.5">
              <summary className="inline-flex cursor-pointer list-none items-center gap-1.5 rounded-sm font-mono text-sm text-link select-none marker:hidden pointer-coarse:min-h-11 [&::-webkit-details-marker]:hidden">
                <span aria-hidden="true" className="transition-transform duration-200 group-open:rotate-90">
                  ›
                </span>
                <span className="group-open:hidden">Show details</span>
                <span className="hidden group-open:inline">Hide details</span>
              </summary>
              <ul className="mt-2.5 max-w-[68ch] space-y-2.5">{rest.map(commit)}</ul>
            </details>
          ) : null}
        </div>
      </li>
    );
  };

  const tagRow = (e: (typeof education)[number], i: number, where: "head" | "root") => (
    <li key={`tag-${e.degree}`} className="git-row" style={rowVars(i)}>
      {gutter(
        <>
          {main(where === "head" ? "head" : "node")}
          <span className="g-at g-node" data-hollow="" {...lane(0, MAIN)} />
        </>,
      )}
      <div className="git-body py-1.5">
        <p className="flex flex-wrap items-baseline gap-x-2.5 gap-y-0.5">
          <code className="rounded-sm border border-border-2 px-1.5 py-px font-mono text-xs text-text">
            tag: {educationTag(e)}
          </code>
          <span className="font-medium text-text">{e.degree}</span>
        </p>
        <p className="mt-1 font-mono text-xs text-muted">
          {e.school} · {e.period} · <span className="text-text">{e.note}</span>
        </p>
      </div>
    </li>
  );

  return (
    <section
      id="experience"
      data-scene="experience"
      aria-labelledby="exp-label"
      className="container-page section-y"
    >
      <SectionHeader
        chapter={2}
        prefix="//"
        label="Experience"
        id="exp-label"
        title="Where I've shipped"
        ask="Walk me through his experience."
      />

      <p className="mb-5 overflow-x-auto font-mono text-sm whitespace-nowrap text-muted" aria-hidden="true">
        <span className="text-accent">$</span> git log --graph --oneline career
      </p>

      <GraphReveal>
        <ol
          className="git"
          style={{ "--L": lanes, "--n": total } as Vars}
          aria-label="Career history, newest first"
        >
          {tagTop ? tagRow(tagTop, 0, "head") : null}
          {rows.map((row, n) => (row.kind === "block" ? blockRow(row, n + 1) : eventRow(row, n + 1)))}
          {tagsBelow.map((e, n) => tagRow(e, rows.length + 1 + n, "root"))}
        </ol>
      </GraphReveal>
      <p className="relative h-0">
        <Shard id="experience" className="absolute top-2 right-0" />
      </p>
    </section>
  );
}
