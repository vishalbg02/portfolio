import Link from "next/link";
import { profile } from "@/content/profile";
import { buttonClass } from "@/components/ui/Button";
import { LocalTime } from "@/components/layout/LocalTime";
import { NightStatus } from "./NightStatus";
import { Magnetic } from "./Magnetic";
import { HeroFieldLoader } from "./HeroFieldLoader";
import { KineticName } from "./KineticName";
import { LiveStatus } from "./LiveStatus";
import { PortraitFrame } from "./PortraitFrame";
import { PathChooser } from "./PathChooser";
import { Greeting } from "./Greeting";
import { resumeHref } from "@/lib/site";

const quietLink =
  "tap-slop inline-flex min-h-6 items-center gap-1 rounded-sm px-1 text-muted underline-offset-4 transition-colors hover:text-text hover:underline pointer-coarse:min-h-11";

export function Hero() {
  const [city] = profile.location.split(",");

  return (
    <section
      aria-labelledby="hero-title"
      data-scene="hero"
      className="hero relative flex min-h-[calc(100svh-var(--nav-height))] flex-col overflow-hidden"
    >
      <HeroFieldLoader />

      <div
        data-camera=""
        className="relative z-10 container-page grid flex-1 content-start items-center gap-12 py-10 lg:grid-cols-[minmax(0,1.25fr)_minmax(0,0.75fr)] lg:content-center lg:gap-10 lg:py-16"
      >
        <div>
          <div className="mb-5">
            <Greeting />
          </div>
          <p className="flex items-center gap-2 eyebrow">
            <span aria-hidden="true" className="text-accent">
              ~/
            </span>
            {profile.shortRole} · {city}
          </p>
          <h1
            id="hero-title"
            tabIndex={-1}
            className="mt-5 font-display text-[clamp(3.25rem,12vw,8.5rem)] leading-[0.9] font-semibold tracking-[-0.055em] text-text outline-none"
          >
            <KineticName text={profile.name} />
            <span
              aria-hidden="true"
              className="hero-cursor ml-[0.06em] inline-block h-[0.72em] w-[0.36em] animate-blink rounded-[3px] bg-accent align-[-0.02em]"
            />
          </h1>
          <p className="mt-6 max-w-[34ch] text-xl leading-snug text-muted md:text-2xl">{profile.headline}</p>

          <div className="mt-7 inline-flex max-w-full flex-wrap items-center gap-x-3 gap-y-1 rounded-pill glass px-3.5 py-1.5 font-mono text-[13px] text-muted">
            <span className="inline-flex items-center gap-2 text-text">
              <span aria-hidden="true" className="size-2 animate-pulse-dot rounded-pill bg-accent" />
              <NightStatus day={profile.status} />
            </span>
            <span aria-hidden="true" className="hidden sm:inline">
              ·
            </span>
            <span>
              {city}, IN <span aria-hidden="true">·</span> <LocalTime />
            </span>
          </div>

          <div className="mt-9 flex flex-wrap items-center gap-3">
            <Magnetic>
              <Link
                href="/#work"
                prefetch={false}
                data-cursor="open"
                className="hero-primary inline-flex h-13 items-center gap-2 rounded-pill bg-accent px-7 text-base font-semibold text-accent-ink shadow-[var(--shadow-soft)] transition-transform duration-300 ease-[var(--ease-spring)] hover:scale-[1.03] active:scale-[0.98]"
              >
                View work
                <span aria-hidden="true">↓</span>
              </Link>
            </Magnetic>
            <Magnetic>
              <Link
                href="/#ask"
                prefetch={false}
                data-grid-open=""
                data-cursor="ask"
                className={buttonClass(
                  "ghost",
                  "md",
                  "h-13 rounded-pill glass px-6 hover:border-[var(--border-2)]",
                )}
              >
                Ask GRID
              </Link>
            </Magnetic>
          </div>

          <PathChooser />
          <p className="mt-3 flex flex-wrap items-center gap-x-1 gap-y-1 font-mono text-xs text-muted">
            <a
              href={resumeHref}
              target="_blank"
              rel="noopener"
              data-track="resume_download"
              className={quietLink}
            >
              résumé <span aria-hidden="true">↗</span>
              <span className="sr-only"> (PDF, opens in a new tab)</span>
            </a>
            <span aria-hidden="true">·</span>
            <Link href="/#contact" className={quietLink}>
              contact
            </Link>
            <span aria-hidden="true">·</span>
            <Link href="/?tour=1" prefetch={false} data-tour-open="" className={quietLink}>
              <span aria-hidden="true">▶</span> 60-second tour
            </Link>
          </p>
        </div>

        <div className="relative mx-auto w-full max-w-[420px] lg:mx-0 lg:ml-auto">
          <div data-tilt="6" className="tilt relative rounded-panel">
            <div className="portrait-ring rounded-panel p-px">
              <PortraitFrame name={profile.name} />
            </div>
          </div>
          <div
            data-depth=""
            style={{ ["--depth" as string]: "-0.2" }}
            className="relative z-10 -mt-16 ml-auto w-[min(100%,380px)] sm:-mr-6 lg:mr-0 xl:-mr-10"
          >
            <LiveStatus />
          </div>
        </div>
      </div>

      <div className="relative z-10 pb-6 text-center md:hidden">
        <a
          href="#work"
          className="tap-slop inline-flex items-center gap-1.5 rounded-sm px-2 py-1 font-mono text-xs text-muted transition-colors hover:text-text"
        >
          scroll{" "}
          <span aria-hidden="true" className="animate-nudge">
            ↓
          </span>
        </a>
      </div>
    </section>
  );
}
