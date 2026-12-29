import { ResumeConfigSchema } from "@/lib/resume/config-schema";

/**
 * ✏️  EDIT THIS FILE TO UPDATE YOUR RÉSUMÉ.   (full guide: docs/UPDATING-RESUME.md)
 *
 * Résumé-only wording lives here. Facts that also appear on the website — work experience,
 * education, certifications, contact details — come from content/profile.ts, so a new
 * internship or certificate is added there ONCE and shows up on the site AND the résumé.
 *
 * After editing:   pnpm resume        → validates, builds the PDF, tells you if it spills past one page
 *                  pnpm resume --open → …and opens it
 *                  git push           → Vercel rebuilds; /resume and /resume.pdf update automatically
 *
 * Wording below is transcribed from your current résumé (Vishal_BG_Resume.pdf).
 */
export const resumeConfig = ResumeConfigSchema.parse({
  updatedAt: "2026-12-29",

  header: {
    subtitle: "Full-Stack Developer | Java, Spring Boot, React, Next.js, Kotlin, SQL",
    location: "Bengaluru, Karnataka",
    email: "primary", // "primary" = vishalbg02@gmail.com · "college" = the university address
  },

  projects: [
    {
      slug: "app-weft",
      title: "App Weft – MCP Server for Claude Code and Codex",
      stack: "Python, MCP, SQLite",
      date: "Dec 2026",
      bullets: [
        "Published an open-source MCP server (npm, PyPI) that lets two AI assistants review work on one thread: 13 tools, CLI, dashboard.",
      ],
    },
    {
      slug: "lansymphony",
      title: "LanSymphony (ZeroConnect) – Offline P2P",
      stack: "Python, Sockets, Fernet",
      date: "Aug 2025",
      bullets: [
        "Built a serverless P2P app (team of 2): video calls, voice, screen sharing, UDP peer discovery, Fernet-encrypted chat and files.",
      ],
    },
  ],

  // Talnio (Social Agent internship) and Golden Verdict (freelance role) are described under Work Experience.
  omittedProjects: [
    { slug: "virtual-tour", reason: "Made room for App Weft on the one-page résumé (2026-12-29)" },
    { slug: "talnio", reason: "Already covered under Work Experience" },
    { slug: "golden-verdict", reason: "Already covered under Work Experience (freelance role)" },
    {
      slug: "global-fire-harmonization",
      reason: "Not on the one-page résumé yet: Vishal decides whether it replaces another project",
    },
  ],

  // Grouped by what recruiters and ATS filters search for. Items mirror content/profile.ts (stack).
  skills: [
    {
      label: "Languages",
      items: ["Java", "JavaScript", "TypeScript", "Python", "SQL", "Kotlin", "Dart", "C++", "HTML5", "CSS3"],
    },
    {
      label: "Backend",
      items: ["Spring Boot", "Spring Security", "Spring Data JPA", "Node.js", "REST APIs", "Microservices"],
    },
    {
      label: "Frontend & Mobile",
      items: ["React", "Next.js", "Tailwind CSS", "Three.js", "Flutter", "React Native"],
    },
    { label: "Databases & Cloud", items: ["MySQL", "Firebase", "Firestore", "MongoDB", "AWS"] },
    {
      label: "AI",
      items: ["Generative AI APIs", "MCP servers", "RAG fundamentals", "Function calling / API integration"],
    },
    { label: "Tools", items: ["Git", "GitHub", "Maven", "Postman", "IntelliJ IDEA", "VS Code", "Vercel"] },
    { label: "Spoken Languages", items: ["English", "Kannada", "Telugu"] },
  ],

  leadership: [
    {
      title: "GATEWAYS 2026 – CS Fest, CHRIST University, Bengaluru",
      date: "2026",
      role: "Core Committee – Technical Team (App Development)",
      bullets: [
        "Developed the official GATEWAYS 2026 fest mobile app using React Native for event schedules and updates.",
      ],
    },
  ],

  achievements: [
    {
      title: "Innovation Sprint 2026 Hackathon – 2nd Place",
      detail: "Dept. of CS (PG), CHRIST University & NEOSTATS",
      date: "Jun 2026",
    },
    {
      title: "24-Hour Hackathon 2026 – 2nd Place",
      detail: "CPCG, CHRIST University, with Pod.ai; built SurakshaAI, a fraud-detection platform",
      date: "Feb 2026",
    },
    {
      title: "Windsurf x The AI Collective OpenBuild – 2nd Place",
      detail: "Bengaluru; built LanSymphony, 20+ teams",
      date: "Aug 2025",
    },
    {
      title: "Gamecraft – 1st Place (Team Lead)",
      detail: "Dept. of CS, CHRIST University; built space game CosmoStrike",
      date: "Aug 2024",
    },
  ],
});
