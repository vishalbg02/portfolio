import type { Metadata } from "next";
import { latestRelease } from "@/content/changelog";
import { profile } from "@/content/profile";
import { JsonLd } from "@/components/seo/JsonLd";
import { SectionHeader } from "@/components/ui/SectionHeader";
import { getGithubData } from "@/lib/github/data";
import { computeStreaks, flattenDays } from "@/lib/github/streaks";
import { insightStore, publicGridStats } from "@/lib/grid/insights";
import { pageJsonLd } from "@/lib/seo/jsonld";
import { pageMetadata } from "@/lib/seo/metadata";
import { site } from "@/lib/site";
import { getStatuses } from "@/lib/status/cache";
import { readUptime } from "@/lib/status/history";
import { relativeTime } from "@/lib/utils/relative-time";
import { nowMs } from "@/lib/utils/now";

export const revalidate = 300;

export const metadata: Metadata = pageMetadata({
  title: "Mission Control",
  description:
    "Live status of Vishal's production sites, this site's latest deploy and his recent GitHub activity, refreshed every few minutes.",
  path: "/mission",
});

const STATE = {
  live: { label: "Up", dot: "bg-accent" },
  degraded: { label: "Slow", dot: "bg-warning" },
  offline: { label: "Down", dot: "bg-danger" },
} as const;

const panel = "rounded-card border border-border bg-surface p-5";
const kicker = "font-mono text-[11px] tracking-[0.12em] text-muted uppercase";

async function gridStats() {
  const store = insightStore();
  if (!store) return null;
  try {
    return await publicGridStats(store, new Date().toISOString().slice(0, 10));
  } catch {
    return null;
  }
}

export default async function MissionPage() {
  const now = nowMs();
  const live = profile.projects.filter((p) => p.live);
  const [statuses, uptime, github, grid] = await Promise.all([
    getStatuses(),
    readUptime(
      live.map((p) => p.slug),
      now,
    ),
    getGithubData(),
    gridStats(),
  ]);
  const days = flattenDays(github.calendar.weeks);
  const month = days.slice(-30);
  const peak = Math.max(1, ...month.map((d) => d.count));
  const week = days.slice(-7).reduce((n, d) => n + d.count, 0);
  const monthTotal = month.reduce((n, d) => n + d.count, 0);
  const lastDay = month.at(-1)?.date;
  const span =
    github.source === "live" || !lastDay
      ? "the last 30 days"
      : `the 30 days to ${new Date(`${lastDay}T00:00:00Z`).toLocaleDateString("en-GB", { day: "numeric", month: "short", year: "numeric", timeZone: "UTC" })}`;
  const streaks = computeStreaks(
    days,
    github.source === "live" || !lastDay ? new Date(now).toISOString().slice(0, 10) : lastDay,
  );
  const checkedAt = statuses[0]?.checkedAt ?? new Date(now).toISOString();
  const names = Object.fromEntries(profile.projects.map((p) => [p.slug, p.name]));

  return (
    <div className="container-page py-12 md:py-20">
      <JsonLd
        data={pageJsonLd("Mission Control", "/mission", [
          { name: "Home", path: "/" },
          { name: "Mission Control", path: "/mission" },
        ])}
      />
      <SectionHeader prefix="●" label="Mission Control" id="mission-label" />
      <h1 className="page-title">Mission Control</h1>
      <p className="mt-3 max-w-2xl text-[17px] leading-relaxed text-muted">
        What is running right now. Every number here is measured, not typed in: the sites are checked from
        this server, the activity comes from GitHub, and nothing on this page is about you.
      </p>
      <p className="mt-2 font-mono text-xs text-muted">
        Checked {relativeTime(checkedAt, now)} · refreshes every 5 minutes
      </p>

      <div className="mt-10 grid gap-4 lg:grid-cols-2">
        <section aria-labelledby="mc-sites" className={`${panel} lg:col-span-2`}>
          <h2 id="mc-sites" className={kicker}>
            Production sites
          </h2>
          <ul className="mt-3 divide-y divide-border">
            {live.map((p) => {
              const s = statuses.find((x) => x.slug === p.slug);
              const state = s?.state ? STATE[s.state] : null;
              const u = uptime?.[p.slug];
              const handedOver = /freelance/i.test(p.type ?? "") && !/present/i.test(p.period ?? "");
              return (
                <li
                  key={p.slug}
                  className="flex flex-wrap items-center gap-x-4 gap-y-1 py-3"
                  data-mc-site={p.slug}
                >
                  <span className="flex min-w-48 flex-1 items-center gap-2.5">
                    <span
                      aria-hidden="true"
                      className={`mc-dot size-2.5 rounded-full ${state?.dot ?? "bg-border-2"}`}
                      data-state={s?.state ?? "unknown"}
                    />
                    <span className="text-text">{p.name}</span>
                    {handedOver ? (
                      <span className="font-mono text-[11px] text-muted">client site, handed over</span>
                    ) : null}
                  </span>
                  <span className="font-mono text-xs text-muted">
                    <span className="text-text">{state?.label ?? "Unknown"}</span>
                    {s?.latencyMs != null ? ` · ${s.latencyMs} ms` : ""}
                    {u && u.checks > 0
                      ? ` · up in ${u.up} of ${u.checks} checks in 24 h${u.avgMs != null ? `, avg ${u.avgMs} ms` : ""}`
                      : " · uptime history not recorded yet"}
                  </span>
                </li>
              );
            })}
          </ul>
          <p className="mt-3 text-xs text-muted">
            A check runs at most once every 5 minutes, and only when someone loads a page that shows status,
            so the count of checks varies with traffic.
          </p>
        </section>

        <section aria-labelledby="mc-deploy" className={panel}>
          <h2 id="mc-deploy" className={kicker}>
            This site
          </h2>
          <dl className="mt-3 grid grid-cols-[auto_1fr] gap-x-4 gap-y-2 text-sm">
            <dt className="text-muted">Version</dt>
            <dd>
              <a href="/changelog" className="text-link underline-offset-4 hover:underline">
                v{latestRelease.version} · {latestRelease.title}
              </a>
            </dd>
            <dt className="text-muted">Deployed</dt>
            <dd>{site.buildTime ? relativeTime(site.buildTime, now) : "Not recorded in this build"}</dd>
            <dt className="text-muted">Commit</dt>
            <dd className="font-mono text-xs">
              {site.commitSha ? (
                <a
                  href={`${site.repo}/commit/${site.commitSha}`}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="text-link underline-offset-4 hover:underline"
                >
                  {site.commitSha.slice(0, 7)} <span aria-hidden="true">↗</span>
                </a>
              ) : (
                "Local build"
              )}
            </dd>
          </dl>
        </section>

        <section aria-labelledby="mc-github" className={panel}>
          <h2 id="mc-github" className={kicker}>
            GitHub, {span}
          </h2>
          <div
            className="mt-3 flex h-20 items-end gap-[3px]"
            role="img"
            aria-label={`${monthTotal} contributions in ${span}`}
          >
            {month.map((d, i) => (
              <span
                key={d.date}
                title={`${d.date}: ${d.count}`}
                className="mc-bar block flex-1 rounded-[2px] bg-accent"
                style={{
                  height: `${Math.max(4, (d.count / peak) * 100)}%`,
                  opacity: d.count ? 1 : 0.25,
                  animationDelay: `${i * 18}ms`,
                }}
              />
            ))}
          </div>
          <dl className="mt-4 grid grid-cols-3 gap-3 text-sm">
            {[
              ["7 days", week],
              ["30 days", monthTotal],
              ["Streak", `${streaks.current} d`],
            ].map(([k, v]) => (
              <div key={k}>
                <dt className="font-mono text-[11px] text-muted">{k}</dt>
                <dd className="text-lg text-text tabular-nums">{v}</dd>
              </div>
            ))}
          </dl>
          {github.activity[0] ? (
            <p className="mt-3 truncate text-xs text-muted">
              Latest push: <span className="text-text">{github.activity[0].repo}</span> ·{" "}
              {relativeTime(github.activity[0].at, now)}
            </p>
          ) : null}
          <p className="mt-1 font-mono text-[11px] text-muted">
            {github.source === "live" ? "Live from GitHub" : "From the last saved snapshot"}
          </p>
        </section>

        {grid ? (
          <section aria-labelledby="mc-grid" className={`${panel} lg:col-span-2`}>
            <h2 id="mc-grid" className={kicker}>
              GRID today
            </h2>
            <p className="mt-3 text-sm">
              <span className="text-2xl text-text tabular-nums">{grid.answeredToday}</span>{" "}
              <span className="text-muted">questions answered today (UTC)</span>
            </p>
            {grid.topics.length ? (
              <p className="mt-2 text-sm text-muted">
                Most asked about:{" "}
                <span className="text-text">
                  {grid.topics.map((t) => names[t.value] ?? t.value).join(", ")}
                </span>
              </p>
            ) : null}
            <p className="mt-3 text-xs text-muted">
              Counted only from visitors who chose to share anonymous GRID stats. No questions are shown here.
            </p>
          </section>
        ) : null}
      </div>
    </div>
  );
}
