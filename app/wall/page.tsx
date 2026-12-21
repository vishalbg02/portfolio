import type { Metadata } from "next";
import { JsonLd } from "@/components/seo/JsonLd";
import { SectionHeader } from "@/components/ui/SectionHeader";
import { WallLoader } from "@/components/wall/WallLoader";
import { pageJsonLd } from "@/lib/seo/jsonld";
import { pageMetadata } from "@/lib/seo/metadata";
import { PER_VISITOR_SEC } from "@/lib/wall/shared";

export const metadata: Metadata = pageMetadata({
  title: "Pixel wall",
  description:
    "A small shared canvas: every visitor can place one pixel every couple of minutes to leave a mark.",
  path: "/wall",
});

export default function WallPage() {
  return (
    <div className="container-page py-12 md:py-20">
      <JsonLd
        data={pageJsonLd("Pixel wall", "/wall", [
          { name: "Home", path: "/" },
          { name: "Pixel wall", path: "/wall" },
        ])}
      />
      <SectionHeader prefix="▦" label="Pixel wall" id="wall-label" />
      <h1 className="page-title">Pixel wall</h1>
      <p className="mt-3 max-w-2xl text-[17px] leading-relaxed text-muted">
        A shared canvas for everyone who visits. Pick a colour and place one pixel every{" "}
        {PER_VISITOR_SEC / 60} minutes. There are no names, no text and no uploads, only five colours on a
        small grid.
      </p>
      <div className="mt-8">
        <WallLoader />
      </div>
      <noscript>
        <p className="mt-4 text-sm text-muted">The wall needs JavaScript.</p>
      </noscript>
    </div>
  );
}
