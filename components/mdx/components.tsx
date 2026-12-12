import type { ComponentProps } from "react";
import { Demo } from "@/components/demo/Demo";
import { ArchitectureDiagram } from "@/components/diagram/ArchitectureDiagram";
import { graphs } from "@/components/diagram/graphs";
import type { ProjectSlug } from "@/lib/content/profile-schema";
import { slugify } from "@/lib/utils/slugify";
import { AppShot } from "./AppShot";
import { Decision, Decisions } from "./Decisions";
import { Snippet } from "./Snippet";

const prose = "max-w-[68ch]";

/** Typography shared by case studies and Ship Log posts. */
export function getBaseMdxComponents() {
  return {
    // id = slug of the heading, so citations can deep-link ("/work/talnio#key-decisions").
    h2: ({ children, ...p }: ComponentProps<"h2">) => (
      <h2
        id={slugify(String(children))}
        className="mt-14 mb-4 border-t border-border pt-8 text-2xl font-semibold text-text first:mt-0 first:border-0 first:pt-0"
        {...p}
      >
        {children}
      </h2>
    ),
    h3: (p: ComponentProps<"h3">) => <h3 className="mt-8 mb-2 text-lg font-semibold text-text" {...p} />,
    p: (p: ComponentProps<"p">) => (
      <p className={`${prose} my-4 text-[17px] leading-[1.7] text-muted`} {...p} />
    ),
    ul: (p: ComponentProps<"ul">) => (
      <ul
        className={`${prose} my-4 space-y-2.5 pl-5 text-[17px] leading-[1.7] text-muted marker:text-accent [&>li]:list-['›_'] [&>li]:pl-2`}
        {...p}
      />
    ),
    li: (p: ComponentProps<"li">) => <li {...p} />,
    strong: (p: ComponentProps<"strong">) => <strong className="font-semibold text-text" {...p} />,
    a: (p: ComponentProps<"a">) => <a className="text-link underline underline-offset-4" {...p} />,
    code: (p: ComponentProps<"code">) => (
      <code
        className="rounded-[4px] border border-border bg-surface px-1.5 py-0.5 font-mono text-[0.9em] text-text"
        {...p}
      />
    ),
    ol: (p: ComponentProps<"ol">) => (
      <ol
        className={`${prose} my-4 list-decimal space-y-2.5 pl-6 text-[17px] leading-[1.7] text-muted marker:text-muted`}
        {...p}
      />
    ),
    blockquote: (p: ComponentProps<"blockquote">) => (
      <blockquote className={`${prose} my-6 border-l-2 border-accent pl-4 text-[17px] text-text`} {...p} />
    ),
    // a code block can be wider than a phone: focusable, so a keyboard can scroll it (axe: scrollable-region-focusable)
    pre: (p: ComponentProps<"pre">) => (
      <pre
        tabIndex={0}
        className="my-6 overflow-x-auto rounded-card border border-border bg-surface p-4 font-mono text-[13px] leading-relaxed text-text [&_code]:border-0 [&_code]:bg-transparent [&_code]:p-0"
        {...p}
      />
    ),
  };
}

/** MDX element map for a case study. `slug` binds <Architecture /> to the right graph. */
export function getMdxComponents(slug: ProjectSlug) {
  return {
    ...getBaseMdxComponents(),
    Decisions,
    Decision,
    Snippet,
    AppShot,
    Demo: () => <Demo slug={slug} />,
    Architecture: () => <ArchitectureDiagram graph={graphs[slug]} />,
  };
}
