import { ScenesSchema, type Scene } from "@/lib/content/scene-schema";

/**
 * How each project is told in the Work showcase (desktop: pinned scenes scrubbed by scroll; phone: story cards).
 * Facts come from content/profile.ts: `outcome` and `proof` are checked against it by a unit test. Beat
 * captions only say what is visible in the capture. Golden Verdict's dashboards are private, so its last two
 * beats are labelled illustrations; LanSymphony is a desktop app, so its beats are the protocol drawn in code.
 *
 * (The brief also listed "key exchange" for LanSymphony. Its code has none: both peers derive the key from a shared
 * passphrase with PBKDF2, so it is not shown.)
 */
const scenes: Scene[] = [
  {
    slug: "app-weft",
    frame: "browser",
    frameLabel: "vishalbg02.github.io/AppWeft",
    outcome: "A local MCP server that lets Claude Code and Codex work together on one shared thread.",
    proof: [
      "Published on npm, PyPI and the MCP Registry",
      "13 MCP tools on one SQLite job queue",
      "No separate account or API key",
    ],
    hero: { type: "still", id: "aw-dashboard-desktop" },
    beats: [
      {
        id: "dashboard",
        label: "The dashboard",
        caption: "Start a handoff, then find its files and jobs in one place. Shown with sample data.",
        media: { type: "still", id: "aw-dashboard-desktop" },
      },
      {
        id: "bug",
        label: "Spot the extra $5",
        caption: "A $50 cart should ship free, but the checkout charges $55.",
        media: { type: "still", id: "aw-bug-desktop" },
      },
      {
        id: "fix",
        label: "Check the fix",
        caption: "With >= in place of >, all three carts match the offer.",
        media: { type: "still", id: "aw-fix-desktop" },
      },
      {
        id: "thread",
        label: "One shared thread",
        caption: "Claude's review of two images, with a button to ask ChatGPT Desktop next.",
        media: { type: "still", id: "aw-thread-desktop" },
      },
    ],
  },
  {
    slug: "golden-verdict",
    frame: "browser",
    frameLabel: "goldenverdict.com",
    outcome: "Production SaaS for Customers, Legal Partners, Managers and Administrators.",
    proof: [
      "Role-based access for four user roles",
      "Admin dashboards for 50+ services",
      "Unique request IDs on Firestore",
    ],
    hero: { type: "clip", id: "gv-scroll" },
    beats: [
      {
        id: "home",
        label: "The home page",
        caption: "One platform for legal and tax compliance, with fixed prices.",
        media: { type: "still", id: "gv-home-desktop" },
      },
      {
        id: "service",
        label: "Read a service",
        caption: "Public service pages, optimised for search.",
        media: { type: "still", id: "gv-service-desktop" },
      },
      {
        id: "steps",
        label: "How it works",
        caption: "From browsing a service to completion, in four steps.",
        media: { type: "still", id: "gv-steps-desktop" },
      },
      {
        id: "track",
        label: "Track REQ-····",
        caption: "Every application gets a unique request ID and automated status updates.",
        media: { type: "illustration", id: "gv-track" },
      },
    ],
    illustrationNote: "The last beat is an illustration: the real dashboards are private.",
  },
  {
    slug: "global-fire-harmonization",
    frame: "browser",
    frameLabel: "github.com/vishalbg02/global-fire-harmonization",
    outcome:
      "Puts NASA's MODIS and VIIRS hotspots on one scale, with an honest monthly verdict for any place.",
    proof: [
      "0 mismatches in 6,491,894 values",
      "Satellite-change steps disappear in 14 of 14 regions",
      "Led a team of 3 with pre-registered validation",
    ],
    hero: { type: "still", id: "gf-indonesia-desktop" },
    beats: [
      {
        id: "verdict",
        label: "A verdict for a place",
        caption:
          "Indonesia, September 2015: above normal, 265% of normal, more than 99% likely, with the interval against the normal range.",
        media: { type: "still", id: "gf-indonesia-desktop" },
      },
      {
        id: "black-summer",
        label: "Black Summer",
        caption:
          "Australia, December 2019: above normal at 328% of normal, with the trend and the reasons beside it.",
        media: { type: "still", id: "gf-australia-desktop" },
      },
      {
        id: "first-visit",
        label: "First visit",
        caption: "A five-step tour on the real screen, and three example questions to start from.",
        media: { type: "still", id: "gf-tour-desktop" },
      },
    ],
  },
  {
    slug: "talnio",
    frame: "phone",
    frameLabel: "Talnio · Android",
    outcome: "Live on Google Play: real-time attendance, analytics and meetings.",
    proof: [
      "Geolocation- and NFC-based attendance",
      "Live video and audio meetings via Agora",
      "Google Generative AI for productivity workflows",
    ],
    hero: { type: "still", id: "tn-dashboard" },
    beats: [
      {
        id: "attendance",
        label: "Check in",
        caption: "Attendance with a location status and Check In / Check Out.",
        media: { type: "still", id: "tn-attendance" },
      },
      {
        id: "tasks",
        label: "Tasks",
        caption: "My Tasks: status, dates and a slide-to-start control.",
        media: { type: "still", id: "tn-tasks" },
      },
      {
        id: "report",
        label: "Daily report",
        caption: "Write and submit the day's report; earlier reports listed below.",
        media: { type: "still", id: "tn-report" },
      },
      {
        id: "leave",
        label: "Approvals",
        caption: "A manager approves or rejects leave requests.",
        media: { type: "still", id: "tn-leave" },
      },
    ],
  },
  {
    slug: "lansymphony",
    frame: "diagram",
    frameLabel: "local network · no server · no internet",
    outcome: "2nd place at the Windsurf × The AI Collective OpenBuild.",
    proof: [
      "HD video, voice and screen sharing",
      "Peer discovery over UDP",
      "Fernet-encrypted chat, files and voice",
    ],
    hero: { type: "illustration", id: "ls-discover" },
    beats: [
      {
        id: "discover",
        label: "Peers find each other",
        caption:
          "No server: each peer announces itself by UDP broadcast, and the others list it. Drag the peers.",
        media: { type: "illustration", id: "ls-sim" },
      },
      {
        id: "encrypt",
        label: "Encrypted on the wire",
        caption:
          "Chat, files and voice are encrypted with Fernet (AES-128 + HMAC) before they leave the device.",
        media: { type: "illustration", id: "ls-encrypt" },
      },
      {
        id: "calls",
        label: "Video, voice, screen",
        caption: "HD video calling, voice and screen sharing, side by side, each on its own thread.",
        media: { type: "illustration", id: "ls-calls" },
      },
    ],
    illustrationNote:
      "LanSymphony is a desktop app, so its protocol is drawn in code here; the case study shows the app itself.",
  },
  {
    slug: "virtual-tour",
    frame: "browser",
    frameLabel: "virtual-tour-opal.vercel.app",
    outcome: "A 360° campus tour with interactive hotspots, live on the web.",
    proof: [
      "Interactive hotspots",
      "Multimedia and smooth navigation controls",
      "Responsive on web and mobile",
    ],
    hero: { type: "clip", id: "vt-browse" },
    beats: [
      {
        id: "landing",
        label: "The landing page",
        caption: "The CHRIST VR Experience: the tour, the team, the project and the credits.",
        media: { type: "still", id: "vt-landing-desktop" },
      },
      {
        id: "about",
        label: "About the project",
        caption: "A project overview and its objectives.",
        media: { type: "still", id: "vt-about-desktop" },
      },
      {
        id: "team",
        label: "Meet the team",
        caption: "The people behind the project.",
        media: { type: "still", id: "vt-team-desktop" },
      },
    ],
  },
];

export const sceneList: Scene[] = ScenesSchema.parse(scenes);
export const sceneFor = (slug: string) => sceneList.find((s) => s.slug === slug);
