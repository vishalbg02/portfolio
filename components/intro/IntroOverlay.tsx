import { profile } from "@/content/profile";
import { getGithubData } from "@/lib/github/data";
import type { ContributionCalendar } from "@/lib/github/types";

/**
 * The opening sequence's stage (docs/INTRO.md). It exists only while <html data-intro> is "play" or "short" (set by
 * the head script, lib/intro/script.ts), and CSS removes it by itself whatever happens (styles/intro.css).
 *
 *  - Beat 1, the boot log, and every line of text are HTML and CSS: they paint with the first frame.
 *  - Beats 2–5 are drawn by the intro engine on a canvas it puts in `[data-intro-stage]` (lib/intro/engine).
 *  - If the engine never arrives, CSS plays a compact fallback (GRID's face assembles, the two lines, the hand-over).
 *
 * The facts are server-rendered from the same data the page shows (the project count, the Activity section's
 * contribution total and its year of levels), so the intro prints exactly what the page prints. The status line is
 * filled only from a real answer from /api/status, never invented.
 *
 * The engine runs before React hydrates, so what it changes must not look like a hydration mismatch (React would
 * re-render the whole page and wipe <html data-intro>): its canvas lives in an element React does not hydrate into,
 * and the two texts it updates (the counter, the status) suppress the mismatch check.
 *
 * Decoration is aria-hidden; the Skip button is a real button. Any click, tap, key, wheel or scroll skips too.
 */
const fmt = (n: number) => n.toLocaleString("en-US");

/** The year as 371 digits (53 weeks × 7 days, oldest first; a missing day is 0), about 150 B gzipped. */
export function rainLevels(calendar: ContributionCalendar): string {
  const weeks = calendar.weeks.slice(-53);
  let out = "";
  for (let w = 0; w < 53; w++) {
    const days = weeks[w - (53 - weeks.length)] ?? [];
    const byDay = new Array<number>(7).fill(0);
    for (const day of days) byDay[new Date(`${day.date}T00:00:00Z`).getUTCDay()] = day.level;
    out += byDay.join("");
  }
  return out;
}

/** GRID's resting face for the CSS fallback (as GridFace's idle pattern): two eyes and a smile. */
const LIT = new Set(["1,1", "3,1", "0,3", "4,3", "1,4", "2,4", "3,4"]);
const EYES = new Set(["1,1", "3,1"]);
const face = Array.from({ length: 25 }, (_, i) => {
  const c = i % 5;
  const r = Math.floor(i / 5);
  const key = `${c},${r}`;
  return {
    cls: [LIT.has(key) ? "on" : "", EYES.has(key) ? "eye" : ""].filter(Boolean).join(" ") || undefined,
    d: Math.max(Math.abs(c - 2), Math.abs(r - 2)),
  };
});

const line = (n: number, i: number) => ({ ["--n" as string]: n, ["--i" as string]: i });

export async function IntroOverlay() {
  const { calendar } = await getGithubData();
  const total = fmt(calendar.total);
  const probe = profile.projects.find((p) => p.live);
  const host = probe?.live ? new URL(probe.live).host.replace(/^www\./, "") : null;
  const boot = [
    "> booting vishal-bg…",
    `> ${profile.projects.length} projects found`,
    ...(host ? [`> ${host} · `] : []),
    `> ${total} contributions loaded`,
  ];
  const say1 = "Hi, I'm Vishal.";
  const say2 = "…and I'm GRID, his AI.";

  return (
    <div id="intro" className="intro">
      <div className="intro-decor" aria-hidden="true">
        {/* the engine owns what is inside (its canvas): React leaves it alone, before and after hydration */}
        <div
          className="intro-stage"
          data-intro-stage=""
          data-levels={rainLevels(calendar)}
          data-hairline="0"
          dangerouslySetInnerHTML={{ __html: "" }}
        />
        <div className="intro-boot">
          {boot.map((text, i) => (
            <p key={i} className="intro-type" style={line(text.length + (i === 2 && host ? 9 : 0), i)}>
              {text}
              {i === 2 && host ? (
                <span data-intro-status="" data-slug={probe!.slug} suppressHydrationWarning>
                  checking…
                </span>
              ) : null}
            </p>
          ))}
          <p className="intro-type intro-wake" style={line(16, boot.length)}>
            {"> waking GRID… "}
            <b className="intro-caret" />
          </p>
        </div>
        <p className="intro-count">
          <span data-intro-count="" data-total={calendar.total} suppressHydrationWarning>
            {total}
          </span>{" "}
          contributions
        </p>
        <p className="intro-say intro-say-1">
          <span className="intro-type" style={line(say1.length, 0)}>
            {say1}
          </span>
        </p>
        <p className="intro-say intro-say-2">
          <span className="intro-type" style={line(say2.length, 0)}>
            {say2}
          </span>
        </p>
        <div className="intro-fb">
          <div className="intro-face">
            {face.map((f, i) => (
              <b key={i} className={f.cls} style={{ ["--fd" as string]: f.d }} />
            ))}
          </div>
        </div>
      </div>
      <button type="button" className="intro-skip">
        Skip intro <span aria-hidden="true">⏭</span>
      </button>
    </div>
  );
}
