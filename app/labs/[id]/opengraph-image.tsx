import { LABS, isLabId } from "@/lib/labs";
import { OG_SIZE, OG_TYPE, renderOg } from "@/lib/seo/og";

export const alt = "An experiment in Labs — Vishal B G";
export const size = OG_SIZE;
export const contentType = OG_TYPE;

export function generateStaticParams() {
  return LABS.map((l) => ({ id: l.id }));
}

export default async function Image({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const lab = isLabId(id) ? LABS.find((l) => l.id === id)! : null;
  return renderOg({
    title: lab ? lab.title : "Labs",
    kicker: lab ? `Experiment · ${lab.kind}` : "Labs",
    path: lab ? `/labs/${lab.id}` : "/labs",
  });
}
