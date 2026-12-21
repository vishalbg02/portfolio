import Link from "next/link";

const PATHS = [
  { label: "hire", hint: "résumé, skills and contact on one screen", href: "/recruiter", track: "recruiter" },
  { label: "read the code", hint: "case studies and architecture", href: "/work", track: "engineer" },
  { label: "explore", hint: "ask GRID and find the secrets", href: "/#ask", track: "explorer" },
] as const;

export function PathChooser() {
  return (
    <nav
      aria-label="I'm here to"
      className="mt-7 flex flex-wrap items-center gap-x-2 gap-y-2 font-mono text-xs text-muted"
    >
      <span className="basis-full sm:basis-auto">I&apos;m here to</span>
      {PATHS.map((p, i) => (
        <span key={p.href} className="inline-flex items-center gap-2">
          {i > 0 ? <span aria-hidden="true">·</span> : null}
          <Link
            href={p.href}
            title={p.hint}
            data-track="path_choice"
            data-track-path={p.track}
            className="tap-slop inline-flex min-h-6 items-center rounded-sm px-1 text-text underline decoration-[var(--border-2)] underline-offset-4 transition-colors hover:text-accent hover:decoration-[var(--accent)] pointer-coarse:min-h-11"
          >
            {p.label}
          </Link>
        </span>
      ))}
    </nav>
  );
}
