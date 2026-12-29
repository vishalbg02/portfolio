import { profile, projectBySlug } from "@/content/profile";
import { resumeConfig } from "@/content/resume";
import type { ProjectSlug } from "@/lib/content/profile-schema";
import { runMatch } from "@/lib/match/run";
import { shipped } from "@/lib/site";
import { getStatuses } from "@/lib/status/cache";
import { BRIEF_PROMPT, type GridMode } from "../modes";
import type { Source, ToolName, UiPart } from "../protocol";
import {
  bookPart,
  confirmPart,
  livePart,
  contactCard,
  demoPart,
  diagramPart,
  matchSkill,
  navigatePart,
  projectCard,
  briefPart,
  rolePart,
  skillEvidence,
  statsPart,
  tourPart,
  gamePart,
  type ContactKind,
} from "./cards";
import { GAMES, GAME_IDS, findGame } from "@/lib/arcade/games";
import { looksLikeJobDescription, norm } from "./jd";
import { draftPart, type DraftContext } from "./drafts";
import { findInterviewNote, interviewCard } from "./interview";
import { extractSlots } from "./slots";
import { currentPresence } from "@/lib/live/read";
import { cleanRole, requirementsFor, resumeCard } from "./resume";
import { SourceRegistry } from "./sources";
import { routeSlash } from "./slash";
import { buildStackGroups, buildUseNodes } from "@/lib/stack/usage";
import type { SkillGroup } from "@/lib/content/profile-schema";
import { latestRelease } from "@/content/changelog";
import { localTime, nightHint, reachStatus } from "@/lib/availability";
import { nowMs } from "@/lib/utils/now";

export { looksLikeJobDescription, norm };

/**
 * The deterministic router: obvious commands ("show me Talnio", "take me to contact", "how do I reach him",
 * "brief me", a pasted job description) are answered here with NO model call, from content. That keeps the
 * common requests instant and free, works with no API key, and leaves the model for open questions.
 * Anything it is not sure about returns null and goes to the model with the same tools.
 */
export type Routed = {
  /** The cards to render, each with the tool it stands for (for analytics and the tool pills). */
  parts: Array<{ tool: ToolName; part: UiPart }>;
  text: string;
  sources: Source[];
};

const PROJECTS: Array<[ProjectSlug, RegExp]> = [
  ["app-weft", /\bapp ?weft\b|\bweft\b|\bmcp (server|project|bridge)\b/],
  ["golden-verdict", /\bgolden ?verdict\b|\bgv\b/],
  [
    "global-fire-harmonization",
    /\bfire harmoni[sz]ation\b|\bglobal fire\b|\bspace apps\b|\bmodis\b|\bviirs\b|\bwildfires?\b|\bfire (map|globe|project)\b/,
  ],
  ["talnio", /\btalnio\b/],
  ["lansymphony", /\blan ?symphony\b/],
  ["virtual-tour", /\bvirtual tour\b|\bcampus tour\b|\bvr tour\b|\bchrist (university )?(vr|virtual)\b/],
];
export const findProject = (q: string): ProjectSlug | null =>
  PROJECTS.find(([, re]) => re.test(q))?.[0] ?? null;

const SECTIONS: Array<[string, RegExp]> = [
  ["work", /^(work|projects?|portfolio|selected work|work section|projects section)$/],
  ["experience", /^(experience|jobs?|career|work history|employment|internships?)$/],
  ["stack", /^(stack|skills?|tech( stack)?|technolog(y|ies)|tools)$/],
  ["activity", /^(activity|github( activity)?|commits?|contributions?|calendar|contribution calendar)$/],
  ["contact", /^(contact|contact form|get in touch)$/],
  ["resume", /^(resume|cv|resume page)$/],
  ["recruiter", /^(recruiter( mode| page)?|hiring page)$/],
  ["now", /^(now|now page)$/],
  ["privacy", /^(privacy|privacy policy|privacy page)$/],
  ["ask", /^(ask|ask grid|grid)$/],
  ["home", /^(home|top|homepage|home page|landing|start)$/],
];

const GO_VERBS =
  /^(?:please )?(?:(?:can|could|would) you )?(?:go to|take me to|bring me to|navigate to|jump to|scroll to|head to|open|show me|show|view|see|display|pull up|bring up|let me see)\s+(.+)$/;

const clean = (s: string) =>
  s
    .replace(/^(?:the|his|vishal s|vishal's|a|me|up|out)\s+/g, "")
    .replace(/^(?:the|his|vishal s|vishal's)\s+/g, "")
    .replace(/\s+(?:section|page|please|now|for me)$/g, "")
    .trim();

const link = (reg: SourceRegistry, id: string, title: string, url: string, text = "") =>
  `[${reg.addLink(id, title, url, text)}]`;

/* ── briefing ────────────────────────────────────────────────────────────────────────────────────── */

/** "A, B and C". */
const sentenceList = (items: string[]) =>
  items.length < 2 ? items.join("") : `${items.slice(0, -1).join(", ")} and ${items.at(-1)}`;

export function briefing(): Routed {
  const reg = new SourceRegistry();
  const c = {
    about: link(reg, "about", `About ${profile.name}`, "/"),
    status: link(reg, "status", "Availability", "/recruiter"),
    work: link(reg, "work", "Selected work", "/#work"),
    exp: link(reg, "employers", "Experience", "/#experience"),
    awards: link(reg, "recognition", "Recognition", "/#github"),
    edu: link(reg, "education", "Education", "/#experience"),
  };
  const jobs = profile.experience
    .map((e) => `${e.role}, ${e.company.split(",")[0]!.replace(/\s*\(.*$/, "")} (${e.period})`)
    .join("; ");
  const edu = profile.education.map(
    (e) => `${e.degree.replace(/\s*\(.*$/, "")}, ${e.period}${e.note ? ` — ${e.note}` : ""}`,
  );
  const live = profile.projects.filter((p) => p.live || p.store).map((p) => p.name);
  const more = profile.projects.length - live.length;
  const text = [
    `- **${profile.name}**, a ${profile.shortRole.toLowerCase()} in ${profile.location.split(",")[0]}: ${profile.targetRole.coreSkills.slice(0, 4).join(", ")}. ${c.about}`,
    `- ${profile.status}. ${profile.workPreferences.startDate}. ${c.status}`,
    `- Shipped: ${sentenceList(live)} (live)${more > 0 ? `, plus ${more} more ${more === 1 ? "project" : "projects"}` : ""}. ${c.work}`,
    `- Experience: ${jobs}. ${c.exp}`,
    `- Recognition: ${profile.recognition.length} hackathon podium ${profile.recognition.length === 1 ? "finish" : "finishes"}. ${c.awards}`,
    `- Education: ${edu.join("; ")}. ${c.edu}`,
  ].join("\n");
  // the card carries the brief at a glance; the text is the same facts, with a source on each line
  return { parts: [{ tool: "brief_me", part: briefPart() }], text, sources: reg.all() };
}

/* ── intents ─────────────────────────────────────────────────────────────────────────────────────── */

const BRIEF =
  /^(brief me|give me (a )?(quick |short )?(brief|summary|overview|rundown)|(a )?(quick|short) (brief|summary|overview)|in 30 seconds|30 seconds?|tl ?dr|summari[sz]e (him|vishal|this site))\b/;
/** "Who is Vishal?" asks for the person, so it gets the brief (with his portrait), not a search of the site. */
const WHO_IS = /^(?:who(?: is| s|'s)|tell me about) (?:vishal(?: b ?g)?|him|he)\.?$/;
const IDENTITY =
  /^(?:who|what) are you\b|^are you (?:vishal|him|real|a bot|an ai|human|a person|chatgpt)\b|^(?:who|what) is grid\b|\bwhat can you do\b|^(?:help|what do you do)$/;
const STATS =
  /\b(lighthouse|performance score|site stats|web vitals|core web vitals|uptime|last deploy|latest deploy|when was (this|the) (site )?deployed|is (the )?(site|it|everything) (up|live|online|working)|how fast is (this|the) site|status of (his|the) (products|projects|sites))\b/;
const CONTACT_Q =
  /^(?:(?:how|where) (?:do|can|could|should) (?:i|we) (?:contact|reach|hire|email|call|message|get in touch with)|(?:what(?:'s|s| is) )?(?:his|vishal s|vishal's)? ?(?:contact|email|e mail|phone|number|whatsapp|linkedin|github)(?: (?:details|info|address|number|id|profile))?|(?:give|show|share|send) me (?:his )?(?:contact|email|e mail|phone|number|whatsapp|linkedin|github)(?: (?:details|info|address|number|id|profile))?|contact (?:him|vishal)|reach (?:him|vishal)|get in touch)\b/;
/** "Is he available, and how do I reach him?": the how-to-reach part may come after something else. */
const CONTACT_ANYWHERE =
  /\b(?:how|where) (?:do|can|could|should) (?:i|we) (?:contact|reach|hire|email|call|message|get in touch with)\b/;
const REACH_Q =
  /\b(?:how (?:long|quickly|fast|soon) (?:does|will|would|did) (?:he|vishal)(?: usually)? (?:take to )?(?:reply|respond|answer|get back)|when (?:will|would|does|can|could) (?:he|vishal) (?:reply|respond|answer|get back)|(?:reply|response) time|is (?:he|vishal) (?:available|free|open to (?:work|offers|roles|opportunities))|what time is it (?:for (?:him|vishal)|in bengaluru|there)|(?:his|vishal s) (?:local time|time zone|timezone))\b/;
const DIAGRAM = /\b(architecture|diagram|system design|data flow|flow chart)\b/;
const DEMO = /\b(demo|walkthrough|walk through|walkthru|story)\b/;
const SHOW = /\b(show|play|run|start|watch|open|see|view|display|launch)\b/;

const contactKind = (q: string): ContactKind =>
  /\bwhatsapp\b/.test(q)
    ? "whatsapp"
    : /\blinkedin\b/.test(q)
      ? "linkedin"
      : /\bgithub\b/.test(q)
        ? "github"
        : /\b(e mail|email|mail)\b/.test(q)
          ? "email"
          : /\b(phone|number|call)\b/.test(q)
            ? "phone"
            : "all";

/* ── showcase: "show me his best backend work" ─────────────────────────────────────────────────── */

// area words only: a named skill ("show me his Java work") is a skill-evidence question, answered below
const AREAS: Array<[RegExp, string, SkillGroup[]]> = [
  [/\bfull ?stack\b/, "full-stack", ["backend", "frontend", "dataCloud"]],
  [/\b(?:backend|back end|server side)\b/, "backend", ["backend", "dataCloud"]],
  [/\b(?:frontend|front end)\b/, "frontend", ["frontend"]],
  [/\bmobile\b/, "mobile", ["mobile"]],
  [/\b(?:ai|genai|gen ai)\b/, "AI", ["ai"]],
  [/\b(?:networking|network)\b/, "networking", ["networking"]],
];
const ALL_AREAS: SkillGroup[] = ["backend", "frontend", "mobile", "dataCloud", "ai", "networking"];
const SHOWCASE_ASK = /\b(?:show|see|best|strongest|top|favou?rite|most impressive|main|where)\b/;
const PICK_ASK = /\b(?:best|strongest|top|favou?rite|most impressive|standout|proudest)\b/;
const SHOWCASE_WHAT = /\b(?:work|projects?|experience|things he built|stuff)\b/;

/** Drops a skill another one already names ("MySQL" beside "SQL/MySQL"). */
const distinct = (names: string[]) =>
  names.filter((n) => !names.some((o) => o !== n && o.toLowerCase().includes(n.toLowerCase())));

const GROUP_ID: Record<SkillGroup, string> = {
  backend: "backend",
  frontend: "frontend",
  mobile: "mobile",
  dataCloud: "data-cloud",
  ai: "ai",
  networking: "networking",
  tools: "tools",
};

export function rankShowcase(groupKeys: SkillGroup[], only?: "project") {
  const items = buildStackGroups()
    .filter((g) => groupKeys.some((k) => GROUP_ID[k] === g.id))
    .flatMap((g) => g.items);
  return buildUseNodes()
    .filter((n) => !only || n.kind === only)
    .map((n) => ({ n, skills: distinct(items.filter((i) => i.used.includes(n.id)).map((i) => i.name)) }))
    .filter((x) => x.skills.length > 0)
    .sort((a, b) => b.skills.length - a.skills.length || Number(isLive(b.n)) - Number(isLive(a.n)));
}

type Ranked = ReturnType<typeof rankShowcase>[number];

const isLive = (n: { kind: string; id: string }) => {
  const p = n.kind === "project" ? projectBySlug(n.id as ProjectSlug) : undefined;
  return Boolean(p?.live || p?.store);
};

function showOne(x: Ranked, reg: SourceRegistry, parts: Routed["parts"]) {
  if (x.n.kind === "role") {
    const part = rolePart(x.n.name);
    if (part) parts.push({ tool: "show_role", part });
    const role = profile.experience.find((e) => e.short === x.n.name);
    return link(
      reg,
      `role-${x.n.id}`,
      `${x.n.name} — experience`,
      "/#experience",
      role?.points.join(" ") ?? "",
    );
  }
  const part = projectCard(x.n.id as ProjectSlug);
  if (part) parts.push({ tool: "show_project", part });
  const project = projectBySlug(x.n.id as ProjectSlug);
  return link(reg, `project-${x.n.id}`, `${x.n.name} — case study`, x.n.href, project?.summary ?? "");
}

const named = (x: Ranked) => (x.n.kind === "role" ? `the ${x.n.name} ${x.n.sub.split(" · ")[0]}` : x.n.name);

/**
 * "What is his best backend work?": a decision. The pick is the project or role that used the most of his skills in
 * that area (the Stack map's data), that count is the reason, and the runner-up is named after it.
 */
function pickOne(q: string, label: string, groupKeys: SkillGroup[]): Routed | null {
  const nodes = rankShowcase(groupKeys, /\bprojects?\b/.test(q) || !label ? "project" : undefined);
  const [pick, runnerUp] = nodes;
  if (!pick) return null;
  const reg = new SourceRegistry();
  const parts: Routed["parts"] = [];
  const scope = label ? `${label} ` : "";
  const reason =
    pick.skills.length === 1
      ? `it is where he used ${pick.skills[0]}`
      : `it uses ${pick.skills.length} of his ${scope}skills (${pick.skills.slice(0, 5).join(", ")})`;
  const lines = [
    `His strongest ${scope}work is ${named(pick)}: ${reason}${isLive(pick.n) ? " and it is live" : ""}. ${showOne(pick, reg, parts)}`,
  ];
  if (runnerUp)
    lines.push(
      `Runner-up: ${named(runnerUp)}, with ${runnerUp.skills.length} of them. ${showOne(runnerUp, reg, parts)}`,
    );
  return { parts, text: lines.join(" "), sources: reg.all() };
}

export function showcase(q: string): Routed | null {
  if (!SHOWCASE_ASK.test(q) || !SHOWCASE_WHAT.test(q) || findProject(q)) return null;
  const area = AREAS.find(([re]) => re.test(q));
  if (PICK_ASK.test(q)) return area ? pickOne(q, area[1], area[2]) : pickOne(q, "", ALL_AREAS);
  if (!area) return null;
  const [, label, groupKeys] = area;
  const nodes = rankShowcase(groupKeys);
  const role = nodes.find((x) => x.n.kind === "role");
  const projects = nodes.filter((x) => x.n.kind === "project").slice(0, 2);
  if (!role && projects.length === 0) return null;
  const reg = new SourceRegistry();
  const parts: Routed["parts"] = [];
  const lines = [role, ...projects]
    .filter((x): x is Ranked => Boolean(x))
    .map((x) => `${named(x)} (${x.skills.join(", ")}) ${showOne(x, reg, parts)}`);
  return {
    parts,
    text: `Where his ${label} skills show on this site: ${sentenceList(lines)}.`,
    sources: reg.all(),
  };
}

/* ── actions ─────────────────────────────────────────────────────────────────────────────────────── */

const BOOK =
  /\b(?:book|schedule|set up|arrange|fix|plan)\b.{0,30}\b(?:call|meeting|chat|slot|session|catch ?up|interview)\b|\b15 ?(?:min|minutes?)\b.{0,20}\b(?:call|chat|meeting)\b/;
const DRAFT =
  /\b(?:draft|write|compose|prepare|help me (?:write|draft))\b.{0,40}\b(?:invite|invitation|intro|introduction|message|email|note|inquiry|enquiry|hackathon)\b|\bsend (?:him|vishal) an? (?:invite|invitation)\b/;
const MESSAGE =
  /\b(?:send|leave|drop|pass|forward)\b.{0,25}\b(?:message|note|msg|question)\b.{0,25}\b(?:vishal|him)\b|\b(?:message|text|dm|ping)\b (?:vishal|him)\b|\bsend (?:vishal|him) (?:a |an |this |the )?(?:message|note|question)\b|\bi (?:want|would like|d like|wanna) to (?:message|write to|reach out to|talk to|speak to|chat with) (?:vishal|him)\b|\btell (?:vishal|him)\b/;
const LIVE_CHAT =
  /\b(?:live chat|chat live|chat with (?:him|vishal)|talk (?:to|with) (?:him|vishal) (?:live|now|directly)|speak (?:to|with) (?:him|vishal)|is (?:he|vishal) (?:online|around|available now))\b/;
const TOUR_ASK =
  /\b(?:(?:take|give|start|begin|run|play)\s+(?:me\s+)?(?:on\s+)?(?:a\s+|the\s+)?(?:\d+[- ]?(?:second|sec)\s+)?(?:guided\s+)?tour|show\s+me\s+around|guided\s+tour|tour\s+of\s+(?:the\s+|this\s+)?(?:site|portfolio|page))\b/;
const TAILOR =
  /\b(?:tailor|customi[sz]e|adapt|re-?order|re-?arrange|optimi[sz]e|personali[sz]e)\b.{0,40}\b(?:resume|cv)\b|\b(?:resume|cv)\b.{0,30}\btailored\b/;

const draftKindOf = (q: string) =>
  /\b(?:interview|invite|invitation)\b/.test(q)
    ? ("interview_invite" as const)
    : /\bhackathon|team ?mate|teammate\b/.test(q)
      ? ("hackathon_team" as const)
      : /\binquiry|enquiry|project|hire|work with\b/.test(q)
        ? ("project_inquiry" as const)
        : ("intro" as const);

/** "for the Backend Engineer role at Infosys" → { role, company } (from the original text, so capitals survive). */
function draftContext(text: string): DraftContext {
  const role = /\bfor (?:the |a |an )?(.+?)(?: role| position| job)?(?= at |[,.?!]|$)/i.exec(text)?.[1];
  const company = /\bat ((?:[A-Z][\w&.-]*)(?: [A-Z][\w&.-]*){0,3})/.exec(text)?.[1];
  return {
    role: role && role.length <= 60 && !/^(?:me|him|vishal|us)$/i.test(role) ? role : undefined,
    company,
  };
}

/** The message after "saying" / "that" / a colon, for "send him a message saying …". */
const messageBody = (text: string) => {
  const m =
    /(?:\bsaying\b|\bthat says\b|\bwith the message\b|\btell (?:him|vishal)(?: that)?\b)\s*:?\s*([\s\S]+)$|:\s*([\s\S]+)$/i.exec(
      text,
    );
  return (m?.[1] ?? m?.[2] ?? "").trim();
};

async function routeAction(text: string, q: string, mode?: GridMode): Promise<Routed | null> {
  const lead = q.slice(0, 140);

  if (mode === "interview") {
    const hit = findInterviewNote(text);
    if (hit) {
      const part = interviewCard(text);
      return {
        parts: [{ tool: "interview_answer", part }],
        text: hit.entry.answer
          ? "In his own words, from his interview notes."
          : "He hasn't written an answer to that yet, so I won't make one up. I can send him the question.",
        sources: [],
      };
    }
  }

  if (shipped.tour && TOUR_ASK.test(lead)) {
    return {
      parts: [{ tool: "start_tour", part: tourPart() }],
      text: "Starting the 60-second tour. It scrolls through the page; press Esc to stop.",
      sources: [],
    };
  }

  if (LIVE_CHAT.test(lead)) {
    const presence = await currentPresence();
    const part = livePart(presence);
    return {
      parts: [{ tool: "start_live_chat", part }],
      text:
        part.kind === "live" && part.state === "online"
          ? "He's online right now. You can message him from here."
          : part.kind === "live" && part.state === "away"
            ? "He's away at the moment, but you can leave a message and he'll reply by email."
            : "Live chat isn't switched on right now, but you can leave a message and he'll reply by email.",
      sources: [],
    };
  }

  if (REACH_Q.test(lead) && !CONTACT_ANYWHERE.test(lead)) {
    const now = nowMs();
    const status = reachStatus();
    const night = nightHint(now);
    return {
      parts: [{ tool: "book_call", part: bookPart() }],
      text: `${status.state === "available" ? `${profile.status}. ` : ""}${status.reply} It's ${localTime(now)} in ${status.city} right now.${night ? ` ${night}` : ""} You can book a 15-minute call below, or leave a message.`,
      sources: [],
    };
  }

  if (BOOK.test(lead)) {
    const part = bookPart();
    return {
      parts: [{ tool: "book_call", part }],
      text:
        part.kind === "book" && part.calLink
          ? "You can book a call with him below."
          : "Booking isn't set up yet, but you can leave a message and he'll reply with times.",
      sources: [],
    };
  }

  if (DRAFT.test(lead)) {
    const part = draftPart(draftKindOf(lead), draftContext(text));
    return {
      parts: [{ tool: "draft_message", part }],
      text: "Here's a draft to edit. Anything in [brackets] is for you to fill in; you can copy it or send it to him from here.",
      sources: [],
    };
  }

  if (MESSAGE.test(lead)) {
    // who is writing ("I'm Priya from Acme, priya@acme.dev") pre-fills the card; the visitor can change every field
    const part = confirmPart({ ...extractSlots(text), message: messageBody(text) });
    return {
      parts: [{ tool: "send_message_to_vishal", part }],
      text: "Here's your message to him for review. Nothing is sent until you press Send.",
      sources: [],
    };
  }

  if (TAILOR.test(lead)) {
    const focus = /\bfor\s+(?:the |a |an |this |my )?(.+)$/i.exec(text)?.[1]?.trim();
    const requirements = await requirementsFor({ focus });
    if (requirements.length === 0)
      return {
        parts: [],
        text: "Tell me the role or the key skills (or paste the job description) and I'll re-order his résumé for it.",
        sources: [],
      };
    const part = resumeCard(requirements, cleanRole(focus));
    return {
      parts: [{ tool: "tailor_resume", part }],
      text: "Here's his résumé re-ordered for that. It only moves what he already wrote, and the gaps are listed, not hidden.",
      sources: [],
    };
  }

  return null;
}

/* ── the router ──────────────────────────────────────────────────────────────────────────────────── */

const GAMES_Q =
  /\b(?:what|which|any) (?:games?|arcade)\b|\bgames? (?:are |is )?(?:on|in) (?:this|the|his) (?:site|page|portfolio|website)\b|\b(?:is|are) there (?:an? |any )?(?:games?|arcade)\b|\bwhat(?:'s| is| s) in the arcade\b|\btell me about the arcade\b/;
const PLAY_LEAD =
  /^(?:(?:let ?s|let's|lets|can (?:we|i)|i want to|i wanna|wanna|want to|time to|i d like to|i'd like to) )?play\b(.*)$/;
const PLAY_ANYTHING = /^(?:(?:an?|some|the) )?(?:games?|something|round|with you|in the arcade)?[ .!?]*$/;
const ARCADE_ASK =
  /^(?:open|show me|take me to|go to|launch) (?:the )?arcade\b|^i(?:'m| m| am) bored\b|^(?:arcade|take a break)$/;

const DAILY_Q = /\b(daily (puzzle|route|challenge|game)|today'?s (puzzle|route))\b/i;
const NEW_Q = /\b(what'?s new|changelog|release notes|what changed)\b.*\b(site|portfolio|here)?/i;

export function routeExtras(q: string): Routed | null {
  if (DAILY_Q.test(q)) {
    const reg = new SourceRegistry();
    const n = reg.addLink("daily", "Daily route", "/daily");
    return {
      parts: [],
      text: `There's a new Packet Router network every day at midnight UTC, the same for everyone. Route the packet with as few cables as you can, keep a streak, and share your result. [${n}]`,
      sources: reg.all(),
    };
  }
  if (NEW_Q.test(q) && !/\b(vishal|he|his)\b/i.test(q)) {
    const reg = new SourceRegistry();
    const n = reg.addLink("changelog", "Changelog", "/changelog");
    const r = latestRelease;
    return {
      parts: [],
      text: `The latest version of this site is v${r.version}, "${r.title}": ${r.notes[0]!.replace(/\.$/, "")}. The changelog has every release. [${n}]`,
      sources: reg.all(),
    };
  }
  return null;
}

export function routeArcade(q: string): Routed | null {
  const extra = routeExtras(q);
  if (extra) return extra;
  if (GAMES_Q.test(q)) {
    const reg = new SourceRegistry();
    const n = reg.addLink("arcade", "Arcade", "/arcade");
    const list = GAME_IDS.map((id) => `${GAMES[id].title} (${GAMES[id].tagline.toLowerCase()})`);
    return {
      parts: [{ tool: "open_arcade", part: gamePart(null, false) }],
      text: `Five, all in the arcade: ${sentenceList(list)}. Packet Router is a puzzle inspired by his LanSymphony project. Scores stay in your browser. [${n}]`,
      sources: reg.all(),
    };
  }
  const asked = q.match(PLAY_LEAD)?.[1]?.trim();
  const game = asked === undefined ? null : findGame(asked);
  if (!ARCADE_ASK.test(q) && !game && (asked === undefined || !PLAY_ANYTHING.test(asked))) return null;
  return {
    parts: [{ tool: "open_arcade", part: gamePart(game, true) }],
    text: game
      ? `Loading ${GAMES[game].title}. Esc pauses it.`
      : "Opening the arcade. Pick a game; Esc closes it.",
    sources: [],
  };
}

export async function routeIntent(raw: string, opts: { mode?: GridMode } = {}): Promise<Routed | null> {
  const text = raw.trim();
  if (!text) return null;

  const slashed = routeSlash(text, briefing);
  if (slashed) return slashed;

  // A pasted job posting: match it (the model, if available, only extracts the requirements).
  if (looksLikeJobDescription(text)) {
    const result = await runMatch(text);
    const reg = new SourceRegistry();
    const n = reg.addLink("resume", "Résumé", "/resume");
    return {
      parts: [{ tool: "match_job", part: { kind: "match", result } }],
      text: `${result.summary} Gaps are shown as gaps. [${n}]`,
      sources: reg.all(),
    };
  }

  const q = norm(text);

  const arcade = routeArcade(q);
  if (arcade) return arcade;

  // Actions (book a call, draft, message him, tailor the résumé, interview notes) are recognised from how the request
  // starts, so they work even with a long message after them.
  const action = await routeAction(text, q, opts.mode);
  if (action) return action;

  if (q.length > 160) return null; // commands are short; anything long is a real question

  if (q === norm(BRIEF_PROMPT) || BRIEF.test(q) || WHO_IS.test(q)) return briefing();

  if (IDENTITY.test(q))
    return {
      parts: [],
      text: `I'm GRID, ${profile.name}'s AI. I'm not him: I only know what is on this site, and I say so when I don't know something. I can answer questions about his work, experience and skills with sources, show a project, its architecture or a walkthrough, show where he used a skill, match a job description against his profile, and take you to any part of the site.`,
      sources: [],
    };

  if (STATS.test(q)) {
    const reg = new SourceRegistry();
    const n = reg.addLink("site", "How this site is built", "/#github");
    return {
      parts: [{ tool: "get_site_stats", part: await statsPart(await getStatuses().catch(() => [])) }],
      text: `Real numbers: the Lighthouse scores are written by CI against production, and the status is a live probe. [${n}]`,
      sources: reg.all(),
    };
  }

  const project = findProject(q);

  if (project && DIAGRAM.test(q) && !/\bwhy\b/.test(q)) {
    const part = diagramPart(project)!;
    const reg = new SourceRegistry();
    const n = reg.addLink(
      `case-${project}-architecture`,
      `${part.kind === "diagram" ? part.name : project} — Architecture`,
      `/work/${project}#architecture`,
    );
    return {
      parts: [{ tool: "show_diagram", part }],
      text: `Here is the architecture. Press Run request to watch a request travel through it. [${n}]`,
      sources: reg.all(),
    };
  }

  if (project && DEMO.test(q) && SHOW.test(q)) {
    const part = demoPart(project)!;
    return {
      parts: [{ tool: "play_demo", part }],
      text: part.kind === "demo" ? `Opening ${part.name} on the Work stage.` : "",
      sources: [],
    };
  }

  if (CONTACT_Q.test(q) || (CONTACT_ANYWHERE.test(q) && q.split(" ").length <= 14)) {
    const kind = contactKind(q);
    const reg = new SourceRegistry();
    const n = reg.addLink("contact", "How to contact Vishal", "/contact");
    const email = profile.contact.email;
    return {
      parts: [{ tool: "get_contact", part: contactCard(kind) }],
      text:
        kind === "all" || kind === "email"
          ? `${/\bavailab/.test(q) ? `${profile.status}. ` : ""}You can email ${profile.name} at ${email} or use the options below. [${n}]`
          : `Here ${kind === "phone" ? "is his phone number" : `is ${kind}`}. [${n}]`,
      sources: reg.all(),
    };
  }

  // "open the Golden Verdict case study": the case study page (a fixed navigation target)
  const caseStudy = /\b(?:open|go to|take me to|show me|show)\b.*\bcase study\b/.test(q) ? project : null;
  if (caseStudy) {
    const part = navigatePart(caseStudy);
    if (part && part.kind === "navigate")
      return { parts: [{ tool: "navigate", part }], text: `Taking you to the ${part.label}.`, sources: [] };
  }

  // "show me his best backend work": a role card and project cards, from the Stack map's data
  const shown = showcase(q);
  if (shown) return shown;

  // "where did he use X", "evidence for X", "show his X work"
  const skillAsk =
    /\bwhere (?:did|has|does) (?:he|vishal) use(?:d)?\s+(.+)$/.exec(q)?.[1] ??
    /\b(?:evidence|proof) (?:of|for)\s+(.+)$/.exec(q)?.[1] ??
    /\bshow (?:me )?(?:his )?(.+?) (?:experience|work|projects|usage)$/.exec(q)?.[1] ??
    /\bhow (?:much|well) does (?:he|vishal) know\s+(.+)$/.exec(q)?.[1];
  if (skillAsk) {
    const skill = matchSkill(
      skillAsk.replace(/^(?:the|any|some)\s+/, "").replace(/\s+(?:before|anywhere|at all)$/, ""),
    );
    if (skill) {
      const part = skillEvidence(skill);
      const reg = new SourceRegistry();
      const n = reg.addLink("strengths", "Skills", "/#stack");
      return {
        parts: [{ tool: "show_skill_evidence", part }],
        text:
          part.kind === "skill" && part.found
            ? `${skill} shows up in ${part.where.length} place${part.where.length === 1 ? "" : "s"} on this site. [${n}]`
            : `${skill} isn't covered on this site.`,
        sources: reg.all(),
      };
    }
  }

  // "show me Talnio", "open golden verdict", or just the name
  const go = GO_VERBS.exec(q);
  if (project && (go ? clean(go[1]!).split(" ").length <= 6 : q.split(" ").length <= 3) && !DEMO.test(q)) {
    const part = projectCard(project)!;
    const reg = new SourceRegistry();
    const n = reg.addLink(
      `project-${project}`,
      `${part.kind === "project" ? part.name : project} — case study`,
      `/work/${project}`,
    );
    const stage = go ? demoPart(project) : null;
    return {
      parts: [
        { tool: "show_project", part },
        ...(stage ? [{ tool: "play_demo" as const, part: stage }] : []),
      ],
      text:
        part.kind === "project"
          ? `Here is ${part.name}: ${part.tagline}.${stage ? " It's open on the Work stage." : ""} [${n}]`
          : "",
      sources: reg.all(),
    };
  }

  // "go to contact", "take me to his résumé", "scroll to the work section"
  if (go) {
    const what = clean(go[1]!);
    const hit = SECTIONS.find(([, re]) => re.test(what));
    if (hit) {
      const part = navigatePart(hit[0]);
      if (part && part.kind === "navigate")
        return { parts: [{ tool: "navigate", part }], text: `Taking you to ${part.label}.`, sources: [] };
    }
  }

  // an unambiguous request for the résumé file
  if (/^(?:download|get|send me|give me|i want|i need)(?: me)? (?:his |a |the )?(?:resume|cv)\b/.test(q)) {
    const part = navigatePart("resume")!;
    return {
      parts: [{ tool: "navigate", part }],
      text: `His résumé is on this page (updated ${resumeConfig.updatedAt}); the PDF download is there too.`,
      sources: [],
    };
  }

  return null;
}
