import type { Metadata } from "next";
import { ArcadeIndex } from "@/components/arcade/ArcadeIndex";
import { JsonLd } from "@/components/seo/JsonLd";
import { SectionHeader } from "@/components/ui/SectionHeader";
import { GAMES, GAME_IDS } from "@/lib/arcade/games";
import { pageJsonLd } from "@/lib/seo/jsonld";
import { pageMetadata } from "@/lib/seo/metadata";

export const metadata: Metadata = pageMetadata({
  title: "Arcade",
  description:
    "Five small games about a developer's day: a typing race, bug squashing, a deploy runner, a git-branch snake and a network puzzle.",
  path: "/arcade",
});

export default function ArcadePage() {
  return (
    <div className="container-page py-12 md:py-20">
      <JsonLd
        data={pageJsonLd("Arcade", "/arcade", [
          { name: "Home", path: "/" },
          { name: "Arcade", path: "/arcade" },
        ])}
      />
      <SectionHeader prefix="~" label="Arcade" id="arcade-label" />
      <h1 className="page-title">The arcade</h1>
      <p className="mt-3 max-w-2xl text-[17px] leading-relaxed text-muted">
        Five short games about the job: ship commits, squash bugs, dodge failing builds, grow a branch and
        route a packet. Scores stay in this browser. Every game pauses with Esc or P and works with a keyboard
        or touch.
      </p>
      <h2 className="sr-only">Games</h2>
      <div className="mt-10">
        <ArcadeIndex />
      </div>
      <noscript>
        <ul className="mt-6 space-y-2 text-sm text-muted">
          {GAME_IDS.map((id) => (
            <li key={id}>
              {GAMES[id].title}: {GAMES[id].about}
            </li>
          ))}
        </ul>
        <p className="mt-4 text-sm text-muted">The games need JavaScript.</p>
      </noscript>
    </div>
  );
}
