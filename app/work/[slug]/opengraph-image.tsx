import { notFound } from "next/navigation";
import { profile } from "@/content/profile";
import { getAllCaseStudySlugs } from "@/lib/content/work";
import { OG_SIZE, OG_TYPE, renderOg } from "@/lib/seo/og";
import { ogImageFor } from "@/lib/seo/og-media";

export const size = OG_SIZE;
export const contentType = OG_TYPE;
export const alt = "Case study — Vishal B G";

const ACCENT: Record<string, string> = {
  "app-weft": "#a3a878",
  "golden-verdict": "#b4a27c",
  talnio: "#b38c80",
  lansymphony: "#8296b2",
  "virtual-tour": "#9d91b3",
};

export function generateStaticParams() {
  return getAllCaseStudySlugs().map((slug) => ({ slug }));
}

export default async function Image({ params }: { params: Promise<{ slug: string }> }) {
  const { slug } = await params;
  const project = profile.projects.find((p) => p.slug === slug);
  if (!project) notFound();
  return renderOg({
    title: project.name,
    kicker: `Case study · ${project.tagline}`,
    path: `/work/${slug}`,
    accent: ACCENT[slug],
    image: await ogImageFor(slug),
  });
}
