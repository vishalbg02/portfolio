import type { ProjectSlug } from "@/lib/content/profile-schema";
import { AppWeftSketch } from "./visuals/AppWeftSketch";
import { FireSketch } from "./visuals/FireSketch";
import { GoldenVerdictSketch } from "./visuals/GoldenVerdictSketch";
import { LanSymphonySketch } from "./visuals/LanSymphonySketch";
import { TalnioSketch } from "./visuals/TalnioSketch";
import { VirtualTourSketch } from "./visuals/VirtualTourSketch";

/** Code-drawn visual per project (no screenshots). Animates on card hover/focus only. */
export function Sketch({ slug, live }: { slug: ProjectSlug; live?: boolean }) {
  switch (slug) {
    case "app-weft":
      return <AppWeftSketch live={live} />;
    case "golden-verdict":
      return <GoldenVerdictSketch live={live} />;
    case "global-fire-harmonization":
      return <FireSketch live={live} />;
    case "talnio":
      return <TalnioSketch live={live} />;
    case "lansymphony":
      return <LanSymphonySketch live={live} />;
    case "virtual-tour":
      return <VirtualTourSketch live={live} />;
  }
}
