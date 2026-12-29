import type { ProjectSlug } from "@/lib/content/profile-schema";
import { mediaById } from "@/content/media";
import { profile } from "@/content/profile";
import { LiveSite } from "@/components/work/LiveSite";
import { Sketch } from "@/components/work/Sketch";
import { MediaStill } from "@/components/work/stage/Media";
import type { MediaStill as Still } from "@/lib/content/media-schema";
import { GoldenVerdictDemo } from "./demos/GoldenVerdictDemo";
import { LanSymphonyDemo } from "./demos/LanSymphonyDemo";
import { TalnioDemo } from "./demos/TalnioDemo";

/**
 * The demo for a case study (<Demo /> in the MDX). Projects with a live site get it through `LiveSite` (the real site
 * in a frame when it allows that, its real captures otherwise); Golden Verdict also keeps its walkthrough of the
 * private dashboards, drawn in code.
 */
export function Demo({ slug }: { slug: ProjectSlug }) {
  const project = profile.projects.find((p) => p.slug === slug)!;
  switch (slug) {
    case "app-weft":
      return (
        <LiveSite slug={slug} src={project.live!} name={project.name}>
          <MediaStill asset={mediaById("aw-bug-desktop") as Still} sizes="(min-width: 1024px) 720px, 92vw" />
        </LiveSite>
      );
    case "golden-verdict":
      return (
        <>
          <LiveSite slug={slug} src={project.live!} name={project.name}>
            <MediaStill
              asset={mediaById("gv-home-desktop") as Still}
              sizes="(min-width: 1024px) 720px, 92vw"
            />
          </LiveSite>
          <GoldenVerdictDemo live={project.live!} />
        </>
      );
    case "global-fire-harmonization":
      return (
        <figure className="rounded-xl overflow-hidden border border-border bg-surface">
          <MediaStill
            asset={mediaById("gf-indonesia-desktop") as Still}
            sizes="(min-width: 1024px) 720px, 92vw"
          />
          <figcaption className="border-t border-border px-4 py-3 text-sm text-muted">
            The app&apos;s own screenshot, from its README. It runs locally on the full NASA FIRMS archive:{" "}
            <a href={project.repo!} className="text-link underline underline-offset-4">
              set it up from the repository
            </a>
            .
          </figcaption>
        </figure>
      );
    case "talnio":
      return <TalnioDemo store={project.store} />;
    case "lansymphony":
      return <LanSymphonyDemo />;
    case "virtual-tour":
      return (
        <LiveSite slug={slug} src={project.live!} name={project.name}>
          <div className="stage-grid grid size-full place-items-center p-4 pb-20">
            <div className="w-full max-w-[420px]">
              <Sketch slug="virtual-tour" />
            </div>
          </div>
        </LiveSite>
      );
  }
}
