import { Hero } from "@/components/hero/Hero";
import { PageSlide } from "@/components/transitions/PageSlide";
import { IntroLoader } from "@/components/intro/IntroLoader";
import { IntroOverlay } from "@/components/intro/IntroOverlay";
import { JsonLd } from "@/components/seo/JsonLd";
import { homeJsonLd } from "@/lib/seo/jsonld";
import { RailLoader } from "@/components/rail/RailLoader";
import { MeetGrid } from "@/components/sections/MeetGrid";
import { NowSection } from "@/components/sections/NowSection";
import { Contact } from "@/components/sections/Contact";
import { Experience } from "@/components/sections/Experience";
import { LiveGitHub } from "@/components/sections/LiveGitHub";
import { SelectedWork } from "@/components/sections/SelectedWork";
import { Stack } from "@/components/sections/Stack";

const RAIL_SECTIONS = [
  { id: "work", label: "Work" },
  { id: "experience", label: "Experience" },
  { id: "stack", label: "Stack" },
  { id: "github", label: "Activity" },
  { id: "ask", label: "Ask" },
  { id: "now", label: "Now" },
  { id: "contact", label: "Contact" },
];

/**
 * Home: Hero → Work → Experience → Stack → Live GitHub (with award and role milestones on the calendar) → Ask GRID → Now → Contact.
 */
export default function HomePage() {
  return (
    <>
      <IntroOverlay />
      <IntroLoader />
      <JsonLd data={homeJsonLd()} />
      <RailLoader sections={RAIL_SECTIONS} />
      <PageSlide>
        <div>
          <Hero />

          <SelectedWork />

          <Experience />

          <Stack />

          <LiveGitHub />

          <MeetGrid />

          <NowSection />

          <Contact />
        </div>
      </PageSlide>
    </>
  );
}
