import { profile } from "@/content/profile";
import { WhoamiPortrait } from "./WhoamiPortrait";

/** "Master of Computer Applications (MCA)" → "MCA"; "CHRIST (Deemed to be University), Bengaluru" → "CHRIST". */
const degree = profile.education[0];
const course = degree ? (/\(([^)]+)\)/.exec(degree.degree)?.[1] ?? degree.degree) : null;
const school = degree ? degree.school.split(/[(,]/)[0]!.trim() : null;

/**
 * The hero's `whoami`: Vishal's pixel portrait (hover or tap for the real photo) beside a few facts from
 * content/profile.ts. It shares one bracket frame with the ship console (Hero.tsx), and its size is fixed per
 * breakpoint, so it never shifts the layout and never becomes the LCP element (a canvas never does).
 */
export function WhoamiCard() {
  const [city] = profile.location.split(",");
  return (
    <div
      data-testid="whoami-card"
      className="w-full max-w-[520px] rounded-card border border-border bg-bg font-mono text-sm px-shadow"
    >
      <div className="flex items-center gap-3 border-b border-border px-4 py-2.5">
        <span aria-hidden="true" className="flex gap-1.5">
          <span className="size-2.5 rounded-pill border border-border-2" />
          <span className="size-2.5 rounded-pill border border-border-2" />
          <span className="size-2.5 rounded-pill border border-border-2" />
        </span>
        <span className="text-xs text-muted">~/vishalbg — whoami</span>
      </div>
      <div className="flex items-center gap-4 p-4">
        <WhoamiPortrait />
        <div className="min-w-0 text-[13px] leading-relaxed">
          <p className="text-text">
            <span aria-hidden="true" className="text-accent">
              $
            </span>{" "}
            whoami
          </p>
          <p className="mt-1 text-text">{profile.name}</p>
          <p className="text-muted">{profile.shortRole}</p>
          {course && school ? (
            <p className="text-muted">
              {course} · {school}
            </p>
          ) : null}
          <p className="text-muted">{city}, IN</p>
          <p className="mt-3 text-xs text-muted">
            <span className="pointer-coarse:hidden">hover</span>
            <span className="hidden pointer-coarse:inline">tap</span> the squares for the photo
          </p>
        </div>
      </div>
    </div>
  );
}
