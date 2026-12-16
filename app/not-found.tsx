import type { Metadata } from "next";
import { LazySnake } from "@/components/games/LazySnake";
import { ButtonLink } from "@/components/ui/Button";
import { ContactNudge } from "@/components/contact/ContactNudge";

export const metadata: Metadata = { title: "404", robots: { index: false } };

export default function NotFound() {
  return (
    <section className="container-page section-y">
      <div className="grid items-center gap-10 py-6 md:gap-16 lg:grid-cols-[minmax(0,1fr)_360px] lg:py-12">
        <div>
          <p className="font-mono text-sm text-muted">
            <span className="text-accent">$</span> curl -I this-page
          </p>
          <h1 className="page-title mt-3">404 — this page didn&apos;t ship.</h1>
          <p className="mt-3 max-w-md text-lg text-muted">
            The route you asked for doesn&apos;t exist (yet). While you&apos;re here, the board{" "}
            <span className="hidden lg:inline">on the right</span>
            <span className="lg:hidden">below</span> is playable.
          </p>
          <div className="mt-8 flex flex-wrap items-center gap-3">
            <ButtonLink href="/" variant="solid" className="px-shadow">
              Go home
            </ButtonLink>
            <ButtonLink href="/work" variant="ghost">
              See my work
            </ButtonLink>
          </div>
          <ContactNudge
            className="mt-8 max-w-md"
            line="Followed a link that should have worked? Tell me and I'll fix it."
            detail={{ topic: "hi" }}
          />
        </div>
        <div className="flex justify-center lg:justify-end">
          <div className="brackets">
            <LazySnake />
          </div>
        </div>
      </div>
    </section>
  );
}
