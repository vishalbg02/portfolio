import { profile } from "@/content/profile";
import { sceneFor } from "@/content/scenes";
import { RESUME_FILENAME } from "@/lib/resume/model";
import { resumeHref, shipped } from "@/lib/site";
import type { AnalyticsEvent } from "@/lib/analytics";
import { GAMES, GAME_IDS, type GameId } from "@/lib/arcade/games";

/**
 * Command palette registry. Data-driven (no closures) so it can be unit-tested:
 * every link must resolve to a shipped route or an absolute URL.
 */
export type PaletteAction =
  | { type: "route"; href: string }
  | { type: "external"; href: string; event?: AnalyticsEvent }
  | { type: "download"; href: string; filename?: string; event?: AnalyticsEvent }
  | { type: "tel"; href: string }
  | { type: "copy"; text: string; label: string; event?: AnalyticsEvent }
  | { type: "walkthrough"; slug: string; name: string }
  | { type: "arcade"; game: GameId | null }
  | {
      type: "event";
      name:
        | "open-terminal"
        | "open-grid"
        | "open-live"
        | "start-tour"
        | "replay-intro"
        | "toggle-cursor"
        | "open-collection"
        | "open-ambient";
    };

export type PaletteItem = {
  id: string;
  label: string;
  hint?: string;
  keywords?: string[];
  action: PaletteAction;
};

export type PaletteGroup = { heading: string; items: PaletteItem[] };

const { contact } = profile;

export function buildPaletteGroups(): PaletteGroup[] {
  const navigate: PaletteItem[] = [
    {
      id: "nav-home",
      label: "Home",
      hint: "/",
      keywords: ["top", "start"],
      action: { type: "route", href: "/" },
    },
    {
      id: "nav-work",
      label: "Work",
      hint: "#work",
      keywords: ["projects", "selected"],
      action: { type: "route", href: "/#work" },
    },
    {
      id: "nav-experience",
      label: "Experience",
      hint: "#experience",
      keywords: ["intern", "jobs", "timeline"],
      action: { type: "route", href: "/#experience" },
    },
    ...(shipped.log
      ? [
          {
            id: "nav-log",
            label: "Ship Log",
            hint: "/log",
            keywords: ["blog", "posts"],
            action: { type: "route", href: "/log" },
          } satisfies PaletteItem,
        ]
      : []),
    ...(shipped.now
      ? [
          {
            id: "nav-now",
            label: "Now",
            hint: "/now",
            keywords: ["building", "learning"],
            action: { type: "route", href: "/now" },
          } satisfies PaletteItem,
        ]
      : []),
    ...(shipped.resume
      ? [
          {
            id: "nav-resume",
            label: "Résumé",
            hint: "/resume",
            keywords: ["cv", "experience", "skills"],
            action: { type: "route", href: "/resume" },
          } satisfies PaletteItem,
        ]
      : []),
    {
      id: "nav-contact",
      label: "Let's talk",
      hint: "/contact",
      keywords: ["contact", "email", "reach", "hire", "book", "call", "whatsapp", "message"],
      action: { type: "route", href: "/contact" },
    },
  ];

  const actions: PaletteItem[] = [
    {
      id: "act-ask",
      label: "Ask GRID",
      hint: "?",
      keywords: ["chat", "assistant", "question", "ai", "vishal"],
      action: { type: "event", name: "open-grid" },
    },
    ...(shipped.liveChat
      ? [
          {
            id: "act-message-vishal",
            label: "Message Vishal",
            hint: "live chat",
            keywords: ["chat", "talk", "contact", "message", "reach"],
            action: { type: "event", name: "open-live" },
          } satisfies PaletteItem,
        ]
      : []),
    ...(shipped.tour
      ? [
          {
            id: "act-tour",
            label: "Take the 60-second tour",
            hint: "t",
            keywords: ["tour", "guide", "walkthrough", "show me around"],
            action: { type: "event", name: "start-tour" },
          } satisfies PaletteItem,
        ]
      : []),
    {
      id: "act-arcade",
      label: "Open the arcade",
      keywords: ["arcade", "game", "games", "play", "break", "fun"],
      action: { type: "arcade", game: null },
    } satisfies PaletteItem,
    ...GAME_IDS.map(
      (id) =>
        ({
          id: `game-${id}`,
          label: `Play ${GAMES[id].title}`,
          hint: GAMES[id].tagline,
          keywords: ["game", "play", "arcade", id, GAMES[id].title.toLowerCase()],
          action: { type: "arcade", game: id },
        }) satisfies PaletteItem,
    ),
    {
      id: "nav-daily",
      label: "Today's daily route",
      hint: "puzzle",
      keywords: ["daily", "puzzle", "packet", "streak", "wordle", "today"],
      action: { type: "route", href: "/daily" },
    } satisfies PaletteItem,
    {
      id: "act-collection",
      label: "Open your collection",
      keywords: [
        "collection",
        "secrets",
        "achievements",
        "found",
        "discovered",
        "explorer",
        "visit card",
        "cursor",
      ],
      action: { type: "event", name: "open-collection" },
    } satisfies PaletteItem,
    {
      id: "act-ambient",
      label: "Ambient mode",
      hint: "calm full screen",
      keywords: ["ambient", "screensaver", "calm", "relax", "focus", "zen"],
      action: { type: "event", name: "open-ambient" },
    } satisfies PaletteItem,
    {
      id: "nav-labs",
      label: "Labs: small experiments",
      keywords: ["labs", "experiments", "regex", "palette", "colors", "flow", "generative", "art"],
      action: { type: "route", href: "/labs" },
    } satisfies PaletteItem,
    {
      id: "nav-mission",
      label: "Mission Control",
      hint: "live status",
      keywords: ["mission", "status", "uptime", "dashboard", "deploys", "health"],
      action: { type: "route", href: "/mission" },
    } satisfies PaletteItem,
    {
      id: "nav-changelog",
      label: "What's new on this site",
      hint: "changelog",
      keywords: ["changelog", "new", "release", "version", "updates"],
      action: { type: "route", href: "/changelog" },
    } satisfies PaletteItem,
    {
      id: "nav-wall",
      label: "Pixel wall",
      keywords: ["wall", "pixel", "canvas", "draw", "place"],
      action: { type: "route", href: "/wall" },
    } satisfies PaletteItem,
    {
      id: "act-intro",
      label: "Replay intro",
      keywords: ["intro", "opening", "animation", "replay", "grid wakes up"],
      action: { type: "event", name: "replay-intro" },
    } satisfies PaletteItem,
    {
      id: "act-cursor",
      label: "System cursor / site cursor",
      hint: "toggle",
      keywords: ["cursor", "pointer", "mouse", "classic", "native", "system cursor", "accessibility"],
      action: { type: "event", name: "toggle-cursor" },
    } satisfies PaletteItem,
    ...(shipped.resume
      ? [
          {
            id: "act-match",
            label: "Match a job description",
            hint: "/resume",
            keywords: ["jd", "fit", "recruiter", "requirements"],
            action: { type: "route", href: "/resume#match" },
          } satisfies PaletteItem,
        ]
      : []),
    {
      id: "act-copy-email",
      label: "Copy email",
      hint: contact.email,
      keywords: ["mail", "address"],
      action: { type: "copy", text: contact.email, label: "Email", event: "copy_email" },
    },
    {
      id: "act-copy-phone",
      label: "Copy phone",
      hint: contact.phone,
      keywords: ["number", "mobile"],
      action: { type: "copy", text: contact.phone, label: "Phone", event: "copy_phone" },
    },
    {
      id: "act-call",
      label: "Call",
      hint: contact.phone,
      keywords: ["phone", "dial", "tel"],
      action: { type: "tel", href: contact.phoneHref },
    },
    {
      id: "act-whatsapp",
      label: "WhatsApp",
      hint: "↗",
      keywords: ["chat", "message"],
      action: { type: "external", href: contact.whatsapp },
    },
    {
      id: "act-resume",
      label: "Download résumé",
      hint: "PDF",
      keywords: ["cv", "resume"],
      action: { type: "download", href: resumeHref, filename: RESUME_FILENAME, event: "resume_download" },
    },
    {
      id: "act-linkedin",
      label: "Open LinkedIn",
      hint: "↗",
      keywords: ["social"],
      action: { type: "external", href: contact.linkedin },
    },
    {
      id: "act-github",
      label: "Open GitHub",
      hint: "↗",
      keywords: ["code", "repos", "social"],
      action: { type: "external", href: contact.github },
    },
    ...(shipped.terminal
      ? [
          {
            id: "act-terminal",
            label: "Open terminal",
            hint: "~",
            keywords: ["shell", "console", "cli"],
            action: { type: "event", name: "open-terminal" },
          } satisfies PaletteItem,
        ]
      : []),
    ...(shipped.recruiter
      ? [
          {
            id: "act-recruiter",
            label: "Recruiter Mode",
            hint: "/recruiter",
            keywords: ["dense", "summary", "one page", "hiring"],
            action: { type: "route", href: "/recruiter" },
          } satisfies PaletteItem,
        ]
      : []),
  ];

  const projects: PaletteItem[] = profile.projects.flatMap((p) => {
    const items: PaletteItem[] = [];
    if (shipped.caseStudies) {
      items.push({
        id: `proj-${p.slug}-case`,
        label: `${p.name} — case study`,
        hint: p.tagline,
        keywords: [p.slug, ...p.stack],
        action: { type: "route", href: `/work/${p.slug}` },
      });
    }
    if (sceneFor(p.slug)) {
      items.push({
        id: `proj-${p.slug}-walk`,
        label: `Play the ${p.name} walkthrough`,
        hint: "on the Work stage",
        keywords: [p.slug, "walkthrough", "demo", "play", "show me"],
        action: { type: "walkthrough", slug: p.slug, name: p.name },
      });
    }
    if (p.live) {
      items.push({
        id: `proj-${p.slug}-live`,
        label: `${p.name} — open live site`,
        hint: "↗",
        keywords: [p.slug, "live", "demo"],
        action: { type: "external", href: p.live, event: "project_live_click" },
      });
    }
    if (p.store) {
      items.push({
        id: `proj-${p.slug}-play`,
        label: `${p.name} — open on Google Play`,
        hint: "↗",
        keywords: [p.slug, "play", "store", "android", "app"],
        action: { type: "external", href: p.store, event: "project_live_click" },
      });
    }
    return items;
  });
  const alsoBuilt: PaletteItem[] = profile.alsoBuilt.map((p) => ({
    id: `also-${p.slug}`,
    label: `${p.name} — also built`,
    hint: p.tagline,
    keywords: [p.slug, "also built", "hackathon", ...p.stack],
    action: { type: "route", href: `/work#${p.slug}` },
  }));

  return [
    { heading: "Navigate", items: navigate },
    { heading: "Actions", items: actions },
    ...(projects.length + alsoBuilt.length > 0
      ? [{ heading: "Projects", items: [...projects, ...alsoBuilt] }]
      : []),
  ];
}
