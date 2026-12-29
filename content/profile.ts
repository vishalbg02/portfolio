import { ProfileSchema, type Profile } from "@/lib/content/profile-schema";
import { contact } from "./contact";

/**
 * SINGLE SOURCE OF TRUTH for every fact about Vishal.
 * Components, the AI assistant, the résumé PDF and JSON-LD all read from here.
 * Never invent facts. Unknown values are `null` + a TODO(vishal) comment; the UI hides them.
 */
const data = {
  name: "Vishal B G",
  headline: "Full-stack developer turning ideas into products people actually use",
  shortRole: "Full Stack Developer",
  location: "Bengaluru, India",
  timezone: "Asia/Kolkata",
  status: "Available for SDE / Full Stack roles",
  // Your own summary, taken from your current résumé (Vishal_BG_Resume.pdf). "4-time podium finisher"
  // must stay in step with the four entries in `recognition` (a unit test checks this).
  summary:
    "MCA student and Full-Stack Developer skilled in Java, JavaScript/TypeScript, HTML & CSS and SQL, with production experience building Spring Boot REST APIs, React/Next.js web apps and Generative AI integrations. Shipped Talnio (live on Google Play) and Golden Verdict (live SaaS); 4-time hackathon podium finisher.",
  targetRole: {
    title: "Full Stack / Application Development",
    coreSkills: [
      "Java",
      "JavaScript",
      "HTML & CSS",
      "SQL",
      "REST / API & function integration",
      "RAG fundamentals",
    ],
  },
  contact,

  education: [
    {
      degree: "Master of Computer Applications (MCA)",
      school: "CHRIST (Deemed to be University), Bengaluru",
      period: "2026 – 2028 (expected)",
      note: "Pursuing",
    },
    {
      degree: "Bachelor of Computer Applications (BCA)",
      school: "CHRIST (Deemed to be University), Bengaluru",
      period: "2023 – 2026",
      note: "CGPA 8.45 / 10",
    },
  ],

  experience: [
    {
      role: "Freelance Full-Stack Developer",
      company: "Golden Verdict, Bengaluru",
      short: "Golden Verdict",
      period: "Jan 2026 – May 2026",
      current: false,
      kind: "freelance",
      points: [
        "Built and deployed a production legal and tax compliance SaaS (goldenverdict.com) with role-based access for four user roles.",
        "Engineered purchase, document upload and request-ID tracking workflows on Firestore; built admin dashboards for 50+ services; integrated Brevo APIs for invoicing and email.",
      ],
      stack: ["Firestore", "Brevo API"],
    },
    {
      role: "Full-Stack & App Developer Intern",
      company: "Social Agent (Bricstal Pvt. Ltd.), Bengaluru",
      short: "Social Agent",
      period: "Jun 2025 – Mar 2026",
      current: false,
      kind: "internship",
      points: [
        "Built and shipped Talnio, an employee management platform on web (React 19, Tailwind CSS) and mobile (Flutter/Dart) with Firebase Authentication and Cloud Firestore real-time sync — live on Google Play.",
        "Implemented geolocation- and NFC-based attendance with automated PDF/Excel reports for workforce analytics.",
        "Integrated Google Generative AI APIs for productivity workflows and the Agora SDK for live video/audio meetings.",
      ],
      stack: [
        "React",
        "Tailwind CSS",
        "Flutter",
        "Dart",
        "Firebase",
        "Cloud Firestore",
        "Generative AI APIs",
        "Agora SDK",
      ],
    },
    {
      role: "Backend Developer Intern",
      company: "Kaha Technologies Pvt. Ltd. (Cove IoT), Bengaluru",
      short: "Cove IoT",
      period: "May 2024 – Jul 2024",
      current: false,
      kind: "internship",
      points: [
        "Optimised Java Spring Boot backend services for boAt's IoT devices, handling real-time data across concurrent connections.",
        // MySQL: stated by Vishal (2026-10-05), "I used MySQL there with Spring Data JPA".
        "Designed secure REST APIs in Java (Spring Data JPA with MySQL, Spring Security) on Spring Cloud microservices; enhanced device dashboards in AngularJS and TypeScript.",
      ],
      stack: [
        "Java",
        "Spring Boot",
        "Spring Security",
        "Spring Data JPA",
        "MySQL",
        "REST APIs",
        "Microservices",
        "AngularJS",
        "TypeScript",
      ],
    },
  ],

  projects: [
    {
      // Facts from the project's README, VERIFICATION.md and package pages (checked 2026-12-29).
      slug: "app-weft",
      name: "App Weft",
      tagline: "A local MCP server that lets Claude Code and Codex work together",
      type: "Personal · Open source · On npm and PyPI",
      period: "Dec 2026",
      badge: "Open source",
      live: "https://vishalbg02.github.io/AppWeft/",
      repo: "https://github.com/vishalbg02/AppWeft",
      store: null,
      stack: ["Python", "MCP", "SQLite", "Pydantic", "Playwright", "JavaScript"],
      summary:
        "Hands a task from one AI coding assistant to the other on one shared thread, and saves the results as files in your project. Runs locally on macOS and Windows.",
      highlights: [
        "The worked example: a $50 cart that should ship free is charged $55. Claude Code reads the offer, Codex finds a > where the rule needs >=, and Claude Code checks the fix at $49, $50 and $51.",
        "One SQLite job queue behind a command line, a browser dashboard and 13 MCP tools, so a job can be paused, resumed or picked up from another client.",
        "Uses the sign-ins you already have, with no separate account or API key; you choose the model and reasoning effort for each step.",
        "Version 0.4.4 is published on npm, PyPI and the MCP Registry under Apache 2.0, with automated checks on Linux, macOS and Windows.",
      ],
      metrics: [
        { label: "MCP tools", value: "13", ask: "From the README" },
        { label: "Local tests, v0.4.4", value: "178 passed", ask: "From VERIFICATION.md" },
      ],
    },
    {
      slug: "golden-verdict",
      name: "Golden Verdict",
      tagline: "Legal & tax compliance SaaS",
      type: "Freelance · Production",
      period: "Jan 2026 – May 2026",
      badge: null,
      live: "https://goldenverdict.com",
      repo: null,
      store: null,
      stack: ["Next.js", "TypeScript", "Firebase", "Firestore", "Tailwind CSS", "Brevo API"],
      summary:
        "Production SaaS serving Customers, Legal Partners, Managers and Administrators with role-based access control.",
      highlights: [
        "End-to-end service workflows — service purchase, document upload, application tracking via unique request IDs, automated status updates — backed by Firestore transactional operations and a scalable schema.",
        "Admin dashboards managing 50+ services, users, pricing and workflow assignments.",
        "Brevo APIs for automated invoice generation and email; CSRF protection, secure session handling, SEO-optimised public service pages.",
      ],
      metrics: [
        {
          label: "Clients served",
          value: null,
          ask: "How many clients used it while you ran it, if Golden Verdict lets you say",
        },
      ],
    },
    {
      slug: "global-fire-harmonization",
      name: "Global Fire Harmonization",
      tagline: "Did fire activity really change here, or only the satellites watching it?",
      type: "Team of 3 · Project lead · NASA Space Apps Challenge 2026",
      period: "Nov 2026",
      badge: "NASA Space Apps 2026",
      live: null,
      repo: "https://github.com/vishalbg02/global-fire-harmonization",
      store: null,
      stack: [
        "Python",
        "DuckDB",
        "pandas",
        "FastAPI",
        "React",
        "TypeScript",
        "deck.gl",
        "MapLibre",
        "ECharts",
      ],
      summary:
        "NASA's MODIS and VIIRS fire detections put on one scale, with an honest monthly verdict for any place on a 3D globe.",
      highlights: [
        "Raw satellite fire counts stepped up 2.6 to 4.3 times when S-NPP VIIRS joined in 2012 and 1.6 to 2.1 times when NOAA-20 joined in 2018, only because the satellites changed. It puts NASA's MODIS and VIIRS hotspots on one scale.",
        "Every 0.5° cell, country, continent or drawn area gets a monthly verdict from July 2002 to November 2026: above, within or below normal when at least 80% likely, with a 90% interval and the reasons, or “cannot determine” when the evidence is too weak.",
        "The satellite-change steps disappear: the harmonized record stays within ±10% in 14 of 14 regions at 2012, and every number the app shows for method 0.1.0 matched the stored products, with 0 mismatches in 6,491,894 values.",
        "Led a team of 3: set the scope, defined the validation cases, pre-registered the thresholds, and reviewed and merged every pull request. Of 38 results, 18 passed and 18 failed; in extreme months the converted VIIRS reads 20 to 40% low, our own rule rejected the fix, and the app says so.",
      ],
      metrics: [
        { label: "Values checked", value: "6,491,894 · 0 mismatches", ask: "From the README" },
        {
          label: "Pre-registered tests",
          value: "18 pass · 18 fail · 2 inconclusive",
          ask: "From the README",
        },
        { label: "Space Apps result", value: null, ask: "The judging result, once NASA announces it" },
      ],
    },
    {
      slug: "talnio",
      name: "Talnio",
      tagline: "Employee management platform (web + mobile)",
      type: "Internship · Social Agent · Live on Google Play",
      period: "Jun 2025 – Mar 2026", // the internship it was built in
      badge: "Live on Google Play",
      live: null,
      repo: null,
      store: "https://play.google.com/store/apps/details?id=com.talnio.talnio&hl=en_IN",
      stack: [
        "React 19",
        "Tailwind CSS",
        "Flutter",
        "Dart",
        "Firebase Auth",
        "Cloud Firestore",
        "Agora SDK",
        "Google Generative AI",
      ],
      metrics: [
        { label: "Play Store installs", value: null, ask: "The install count on the Play Store listing" },
      ],
      summary:
        "Dual-platform workforce platform with real-time sync, attendance, analytics, meetings and AI automation.",
      highlights: [
        "Geolocation- and NFC-based attendance; automated PDF/Excel analytics reports.",
        "Live video/audio meetings via Agora SDK.",
        "Google Generative AI to automate productivity workflows.",
      ],
    },
    {
      slug: "lansymphony",
      name: "LanSymphony",
      tagline: "Offline peer-to-peer video, voice, screen sharing and files over a local network",
      // Facts from the code (2026-10-06): the OpenBuild build is vishalbg02/Windsurf_EVENT (Aug 2025, no encryption);
      // ZeroConnect (Nov 2025, with Sambhav Jain) added UDP discovery and Fernet encryption for chat, files and voice.
      type: "Team of 2 · Built live at Windsurf × The AI Collective OpenBuild (2nd place), continued as ZeroConnect",
      period: "Aug 2025",
      badge: "2nd place · OpenBuild",
      live: null,
      repo: "https://github.com/sambhav302005-coder/ZeroConnect---Secure-P2P-Communication-Platform",
      store: null,
      stack: ["Python", "Sockets", "Multi-threading", "OpenCV", "CustomTkinter", "Fernet encryption"],
      summary:
        "Serverless, internet-free video calls, voice, screen sharing and file transfer for local networks.",
      highlights: [
        "Built live at OpenBuild: HD video calling with Picture-in-Picture, voice, screen sharing and file transfer between two peers over TCP, with no server and no internet.",
        "Continued as ZeroConnect with Sambhav Jain: automatic peer discovery over UDP broadcast, and chat, files and voice encrypted with Fernet (AES-128 + HMAC) under a PBKDF2-derived key.",
        "Under the hood: discovery on UDP port 9998 every 3 seconds, one TCP session on port 9999, a key from PBKDF2-HMAC-SHA256 with 100,000 iterations, and file transfers up to 100 MB.",
      ],
      metrics: [{ label: "Teams at OpenBuild", value: "20+", ask: "From the OpenBuild results" }],
    },
    {
      slug: "virtual-tour",
      name: "CHRIST University Virtual Tour",
      tagline: "Immersive 360° web experience",
      type: "Personal",
      period: "Jan 2025",
      badge: null,
      live: "https://virtual-tour-opal.vercel.app",
      repo: "https://github.com/vishalbg02/virtual_tour",
      store: null,
      stack: ["React", "Three.js", "TypeScript", "Vercel"],
      summary: "360-degree campus tour with interactive hotspots and multimedia.",
      highlights: [
        "Interactive hotspots, multimedia integration, smooth navigation controls.",
        "Optimised for web and mobile with responsive design.",
      ],
      metrics: [{ label: "Visitors", value: null, ask: "Visitors from Vercel Analytics, if you track them" }],
    },
  ],

  alsoBuilt: [
    {
      slug: "suraksha-ai",
      name: "SurakshaAI",
      tagline: "Explains why a message looks like fraud",
      context: "Solo · 24-Hour Hackathon 2026, CPCG, CHRIST University",
      period: "Feb 2026",
      badge: "2nd place",
      live: "https://suraksha-ai-vishal.vercel.app/",
      repo: "https://github.com/vishalbg02/SurakshaAI",
      stack: ["FastAPI", "BART-MNLI", "Next.js", "Python"],
      summary:
        "Scores a message with rules, a zero-shot language model and a manipulation classifier, then explains which signals fired.",
      metrics: [],
    },
    {
      slug: "intelligent-multi-mode-ai-agent",
      name: "Multi-Mode AI Agent",
      tagline: "One chat that routes each question to the model, the web or your documents",
      context: "Innovation Sprint 2026, Dept. of CS (PG), CHRIST University × NEOSTATS",
      period: "Jun 2026",
      badge: "2nd place",
      live: null,
      repo: "https://github.com/vishalbg02/intelligent-multi-mode-ai-agent",
      stack: ["Groq", "LangChain", "ChromaDB", "Streamlit", "Python"],
      summary:
        "A fast classifier sends each question to general chat, cited web search or retrieval over uploaded PDFs.",
      metrics: [],
    },
    {
      slug: "ksp-crimemind-ai",
      name: "KSP CrimeMind AI",
      tagline: "Ask a police FIR database questions in plain language",
      context: "Datathon 2026",
      period: "Jul 2026",
      badge: null,
      live: null,
      repo: "https://github.com/vishalbg02/KSP-CrimeMind-AI",
      stack: ["TypeScript", "Zoho Catalyst"],
      summary:
        "Built so no application code depends on one dataset: every source passes through validation, mapping and a canonical schema.",
      metrics: [{ label: "Datathon result", value: "Took part", ask: "Vishal, 20 Dec 2026: did not win" }],
    },
    {
      slug: "zeroconnect-workspace",
      name: "ZeroConnect Workspace",
      tagline: "A study group's chat, files and calls on the local network",
      context: "Personal · for CHRIST University study groups",
      period: "Dec 2026",
      badge: null,
      live: null,
      repo: "https://github.com/vishalbg02/ZeroConnect",
      stack: ["Python", "Streamlit", "SQLite", "WebRTC"],
      summary:
        "One computer hosts; others scan an invite and join in the browser over local HTTPS, and the group keeps working with the internet off.",
      metrics: [],
    },
  ],

  recognition: [
    {
      place: "1st Place",
      event: "Gamecraft",
      org: "Dept. of CS, CHRIST University",
      date: "Aug 2024",
      detail: "Team Lead; game: CosmoStrike",
    },
    {
      place: "2nd Place",
      event: "24-Hour Hackathon 2026",
      org: "CPCG, CHRIST University",
      date: "Feb 2026",
      detail: "solo, with Pod.ai; built SurakshaAI, a fraud-detection platform",
    },
    {
      place: "2nd Place",
      event: "Windsurf × The AI Collective OpenBuild",
      org: "Bengaluru",
      date: "Aug 2025",
      detail: "LanSymphony, 20+ teams",
    },
    {
      place: "2nd Place",
      event: "Innovation Sprint 2026",
      org: "Dept. of CS (PG), CHRIST University × NEOSTATS",
      date: "Jun 2026",
      detail: "built a multi-mode conversational AI agent",
    },
  ],
  leadership: [
    "Core Committee, Technical Team (App Development) — GATEWAYS 2026, CHRIST University: built the official fest app in React Native.",
  ],

  // Stated by Vishal (2026-10-04): the skills below that no project or role shows were learned in his degrees.
  skillsNote:
    "Skills named on this site that no project or internship shows were learned during his BCA and MCA at CHRIST (Deemed to be University), Bengaluru.",

  skills: {
    // Python and C++: confirmed by Vishal (2026-10-05), from his résumé.
    backend: [
      "Java",
      "Spring Boot",
      "Spring Security",
      "Spring Data JPA",
      "Node.js",
      "Python",
      "C++",
      "REST APIs",
      "Microservices",
      "SQL/MySQL",
    ],
    frontend: [
      "JavaScript",
      "TypeScript",
      "React",
      "Next.js",
      "HTML5",
      "CSS3",
      "Tailwind CSS",
      "Three.js",
      "AngularJS",
    ],
    mobile: ["Flutter", "Dart", "React Native", "Kotlin", "Android"],
    dataCloud: ["Firebase", "Firestore", "MySQL", "MongoDB", "AWS"],
    ai: ["Generative AI APIs", "MCP servers", "RAG fundamentals", "Function calling / API integration"],
    // Named by Vishal (2026-10-05): what LanSymphony is built on. The encryption is Fernet (checked in its code, 2026-10-06).
    networking: ["Socket programming", "Multithreading", "Encryption (Fernet)"],
    tools: ["Git", "GitHub", "Maven", "Postman", "IntelliJ IDEA", "VS Code", "Vercel"],
  },
  certifications: [
    "AWS Academy Cloud Foundations — Amazon Web Services (2025)",
    "Android App Development with Kotlin — Infosys Springboard (2024)",
    "Introduction to Artificial Intelligence — Infosys Springboard (2024)",
    "Modern Artificial Intelligence Masterclass — Udemy (2026)",
    "Intro to Big Data, Data Science and Artificial Intelligence — Udemy (2026)",
  ],
  languages: ["English", "Kannada", "Telugu"],
  motto: "Ship it. Measure it. Improve it.",
  workPreferences: {
    locations: "Bengaluru preferred; open to relocation",
    modes: ["On-site", "Hybrid", "Remote"],
    startDate: "No notice period; can start within a week",
    roles: [
      "Software Development Engineer (SDE)",
      "Full-Stack Developer",
      "Backend Developer (Java / Spring Boot)",
      "Generative AI application developer",
    ],
  },
  strongestAt: "Full-stack development, and Java with Spring Boot in particular",
  outsideWork: "When he has free time he builds side projects; right now he is focused on his MCA.",
} satisfies Profile;

export const profile: Profile = ProfileSchema.parse(data);

export const projectBySlug = (slug: string) => profile.projects.find((p) => p.slug === slug);
