export type Release = { version: string; date: string; title: string; notes: string[] };

export const releases: Release[] = [
  {
    version: "6.9",
    date: "2026-12-29",
    title: "App Weft",
    notes: [
      "A sixth case study: App Weft, a local MCP server that lets Claude Code and Codex work together, with its real screens and a live demo.",
      "GRID knows App Weft and can say which projects are the most recent.",
      "The résumé, the Now page and the stack are up to date, and the activity feed leaves out forks.",
    ],
  },
  {
    version: "6.8",
    date: "2026-12-21",
    title: "Easy to reach",
    notes: [
      "A Let's talk panel on every page, with a topic-aware message form that accepts an email or a phone number.",
      "Live free times from Cal.com, a reply-time promise and the local time in Bengaluru.",
      "A /contact page with a QR code and a contact card, share images for every page, humans.txt and security.txt.",
      "Every dead end, from the 404 page to an empty log, now offers a way to get in touch.",
    ],
  },
  {
    version: "6.7",
    date: "2026-12-21",
    title: "Reasons to come back",
    notes: [
      "A daily Packet Router route, the same for everyone, with a local streak and a shareable result.",
      "The discoveries became a 20-item collection that unlocks cursors, a theme and build notes.",
      "A welcome back that says what changed since your last visit, and this changelog.",
      "Mission Control, Labs, a shared pixel wall, a visit card and an ambient mode.",
      "The site follows your local time of day, with a small seasonal touch you can switch off.",
    ],
  },
  {
    version: "6.6",
    date: "2026-12-13",
    title: "Arcade",
    notes: [
      "Five small games about the job: Typing Race, Bug Squash, Deploy Runner, Branch Snake and Packet Router.",
      "An optional global board, a break prompt after long reading, and shareable score cards.",
    ],
  },
  {
    version: "6.5",
    date: "2026-12-13",
    title: "Contact, page slides and day mode",
    notes: [
      "The contact form became a git push, with a short animation when a message is sent.",
      "Pages slide between each other where the browser supports View Transitions.",
      "Day mode on warm paper, sound that is off by default, and a Now section.",
    ],
  },
  {
    version: "6.4",
    date: "2026-12-13",
    title: "GRID showpiece",
    notes: [
      "GRID can show cards, draw diagrams, open projects and take you places, and says so when it can't.",
    ],
  },
  {
    version: "6.3",
    date: "2026-12-13",
    title: "Experience, Stack and Activity",
    notes: [
      "Experience drawn as a git graph, the stack as a constellation, and activity as a skyline of real contribution days.",
    ],
  },
  {
    version: "6.2",
    date: "2026-12-13",
    title: "Work storytelling",
    notes: [
      "Each project tells its story as problem, build and result, with the parts that are still placeholders marked.",
    ],
  },
  {
    version: "6.1",
    date: "2026-12-13",
    title: "Hero and a calmer palette",
    notes: [
      "One muted green accent and a neutral scale replace every gradient and glow.",
      "A new hero, and a site cursor that changes with what is under it.",
    ],
  },
  {
    version: "6.0",
    date: "2026-12-12",
    title: "Foundations for the overhaul",
    notes: [
      "Fixes from an audit of the live site and a cinematic layer that stays out of the way of reading.",
    ],
  },
  {
    version: "5.0",
    date: "2026-12-12",
    title: "Portrait, opening sequence and live products",
    notes: [
      "A pixel portrait, a short opening sequence with a visible skip, the signature cursor and live product previews.",
    ],
  },
  {
    version: "4.0",
    date: "2026-12-11",
    title: "Meet GRID and the mobile app feel",
    notes: [
      "GRID's own section, a new opening, inner pages rebuilt, and a phone layout that feels like an app.",
    ],
  },
  {
    version: "3.0",
    date: "2026-10-05",
    title: "GRID, the AI that talks back",
    notes: [
      "GRID answers from the site's own content with sources, can act on the page, and hands over to live chat.",
      "A 3D commit city, the guided tour, the visitor wall and the first hidden achievements.",
    ],
  },
  {
    version: "2.0",
    date: "2026-10-04",
    title: "Grid Rail and case studies",
    notes: ["The Grid Rail, an interactive hero terminal, experience as git history and full case studies."],
  },
  {
    version: "1.0",
    date: "2026-10-03",
    title: "First release",
    notes: [
      "Work, experience, stack, GitHub activity and contact, all from one validated profile file.",
      "The résumé page, Recruiter Mode, the Ship Log, /now, the terminal and the command palette.",
    ],
  },
];

export const latestRelease = releases[0]!;
