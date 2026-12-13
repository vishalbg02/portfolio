import type { Metadata } from "next";
import { DailyLoader } from "@/components/daily/DailyLoader";
import { JsonLd } from "@/components/seo/JsonLd";
import { SectionHeader } from "@/components/ui/SectionHeader";
import { pageJsonLd } from "@/lib/seo/jsonld";
import { pageMetadata } from "@/lib/seo/metadata";

export const metadata: Metadata = pageMetadata({
  title: "Daily route",
  description:
    "One new Packet Router puzzle every day, the same for everyone. Lay the fewest cables from source to destination and keep your streak.",
  path: "/daily",
});

export default function DailyPage() {
  return (
    <div className="container-page py-12 md:py-20">
      <JsonLd
        data={pageJsonLd("Daily route", "/daily", [
          { name: "Home", path: "/" },
          { name: "Arcade", path: "/arcade" },
          { name: "Daily route", path: "/daily" },
        ])}
      />
      <SectionHeader prefix="~" label="Daily" id="daily-label" />
      <h1 className="page-title">Daily route</h1>
      <p className="mt-3 max-w-2xl text-[17px] leading-relaxed text-muted">
        One Packet Router network a day, the same for everyone, new at midnight UTC. Connect the source to the
        destination with as few cables as you can. Your streak is kept in this browser only.
      </p>
      <div className="mt-8">
        <DailyLoader />
      </div>
      <noscript>
        <p className="mt-4 text-sm text-muted">The daily puzzle needs JavaScript.</p>
      </noscript>
    </div>
  );
}
