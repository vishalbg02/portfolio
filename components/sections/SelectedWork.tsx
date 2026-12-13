import Link from "next/link";
import { SectionHeader } from "@/components/ui/SectionHeader";
import { profile } from "@/content/profile";
import { WorkShowcase } from "@/components/work/stage/WorkShowcase";

const link =
  "text-link underline-offset-4 hover:underline pointer-coarse:inline-flex pointer-coarse:min-h-11 pointer-coarse:items-center";

/**
 * Home: the featured projects as a cinematic showcase. Desktop pins a stage that native scroll scrubs through each
 * project's real captures; a phone gets a deck of story cards. The markup is server-rendered; the only
 * client part is the small controller that follows the scroll (components/work/stage).
 */
export function SelectedWork() {
  return (
    <section id="work" data-scene="work" aria-labelledby="work-label" className="container-page section-y">
      <SectionHeader
        chapter={1}
        prefix="{ }"
        label="Work"
        id="work-label"
        title="Selected work"
        ask="Which of his projects should I look at first, and why?"
      />
      <WorkShowcase />
      <p
        className="mt-8 flex flex-wrap items-baseline gap-x-2 gap-y-1 font-mono text-sm text-muted"
        data-also-built-line=""
      >
        <span>Also built:</span>
        {profile.alsoBuilt.map((p) => (
          <span key={p.slug}>
            <Link href={`/work#${p.slug}`} className={link}>
              {p.name}
            </Link>
            <span aria-hidden="true"> ·</span>
          </span>
        ))}
        <Link href="/work" className={link}>
          All {profile.projects.length + profile.alsoBuilt.length} projects, with filters{" "}
          <span aria-hidden="true">→</span>
        </Link>
      </p>
    </section>
  );
}
