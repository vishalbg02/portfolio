import { profile } from "@/content/profile";
import { getGithubData } from "@/lib/github/data";
import { latestTicker } from "@/lib/github/ticker";
import { site } from "@/lib/site";
import { StatusBadge } from "@/components/work/StatusBadge";
import { identityBg } from "@/components/work/identity";
import { Ago } from "./Ago";
import { FocusOnClick } from "./FocusOnClick";
import { HeroPrompt } from "./HeroPrompt";

async function lastCommit() {
  try {
    return latestTicker((await getGithubData()).activity);
  } catch {
    return null;
  }
}

const host = (url: string) => new URL(url).hostname.replace(/^www\./, "");

export async function LiveStatus() {
  const commit = await lastCommit();
  const sites = profile.projects.filter((p) => p.live);
  return (
    <div
      data-testid="live-status"
      data-edge=""
      className="w-full rounded-panel glass font-mono text-[13px] shadow-[var(--px-shadow)]"
    >
      <div className="flex items-center gap-3 border-b border-[var(--glass-border)] px-4 py-2.5">
        <span aria-hidden="true" className="flex gap-1.5">
          <span className="size-2.5 rounded-pill bg-danger/70" />
          <span className="size-2.5 rounded-pill bg-warning/70" />
          <span className="size-2.5 rounded-pill bg-accent/70" />
        </span>
        <span className="text-xs text-muted">~/vishalbg — status</span>
        <span className="ml-auto inline-flex items-center gap-1.5 text-[11px] text-muted">
          <span aria-hidden="true" className="size-1.5 animate-pulse-dot rounded-pill bg-accent" />
          live
        </span>
      </div>
      <FocusOnClick targetId="hero-term-input">
        <div className="px-4 pt-3 pb-4">
          <p className="text-text">
            <span aria-hidden="true" className="text-accent">
              $
            </span>{" "}
            status --live
          </p>
          <dl className="mt-2 grid grid-cols-[auto_minmax(0,1fr)] gap-x-4 gap-y-1.5 text-xs">
            {sites.map((p) => (
              <div key={p.slug} className="contents">
                <dt className="flex items-center gap-2 text-muted">
                  <span aria-hidden="true" className={`size-1.5 rounded-pill ${identityBg[p.slug]}`} />
                  {host(p.live!)}
                </dt>
                <dd className="flex min-w-0 justify-end text-text">
                  <StatusBadge slug={p.slug} bare className="justify-end" />
                </dd>
              </div>
            ))}
            <dt className="text-muted">last commit</dt>
            <dd className="min-w-0 truncate text-right text-text">
              <Ago iso={commit?.at ?? null} />
              {commit ? <span className="text-muted"> · {commit.repo}</span> : null}
            </dd>
            <dt className="text-muted">last deploy</dt>
            <dd className="text-right text-text">
              <Ago iso={site.buildTime} />
            </dd>
          </dl>
          <HeroPrompt />
        </div>
      </FocusOnClick>
    </div>
  );
}
