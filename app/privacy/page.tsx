import type { Metadata } from "next";
import { JsonLd } from "@/components/seo/JsonLd";
import { SectionHeader } from "@/components/ui/SectionHeader";
import { profile } from "@/content/profile";
import { pageJsonLd } from "@/lib/seo/jsonld";
import { pageMetadata } from "@/lib/seo/metadata";

export const metadata: Metadata = pageMetadata({
  title: "Privacy",
  description: "What this site collects (very little), what leaves your browser, and what stays on it.",
  path: "/privacy",
});

/**
 * Plain-language privacy notice. It describes ONLY what the site does today: each phase that adds a
 * feature which handles visitor data (live chat, company links, the presence wall) adds its section
 * here in the same change, so this page never promises or admits more than what is live.
 */
const SECTIONS: ReadonlyArray<{ id: string; title: string; body: string[] }> = [
  {
    id: "short",
    title: "The short version",
    body: [
      "No cookies, no ads, no cross-site tracking, no accounts. Analytics are anonymous and cookieless.",
      "Nothing you type is stored on this site's servers unless a section below says so.",
    ],
  },
  {
    id: "analytics",
    title: "Analytics",
    body: [
      "Page views and web-performance numbers are measured with Vercel Web Analytics and Speed Insights. They do not use cookies and do not identify you.",
      "A few named events are counted (for example “résumé downloaded”, “Omnibar opened” or “GRID question asked”; for GRID also which tool it used, such as “show project”, and which mode you chose). They carry no message text, no names and no contact details.",
    ],
  },
  {
    id: "contact",
    title: "Contact form and booking",
    body: [
      `The form asks only for what a reply needs: your name, an email address or phone number, your message, and optionally what it is about and your role or company. It also sends the path of the page you were on (for example /work/talnio), so ${profile.name} knows what you were reading. Nothing else about you or your device is sent.`,
      `Your message goes to ${profile.name}'s inbox through Resend and, where it is set up, as a notification to his phone through Telegram. It is not kept in a database on this site. If you gave an email address and the site can send from its own domain, you get one confirmation email; nothing else will follow.`,
      "Your contact details are used only to reply to you: never for a newsletter, never shared, never sold. The server counts recent messages per visitor using a salted hash of your IP address, kept for ten minutes, to stop spam; a hidden field catches bots, and there is no CAPTCHA.",
      "Free call times are fetched by this site's server from Cal.com's public calendar for his booking page and shown in your browser's time zone, which never leaves your browser. Booking itself happens on Cal.com, under Cal.com's privacy policy.",
      "Please do not send sensitive information.",
    ],
  },
  {
    id: "ai",
    title: "GRID (AI assistant)",
    body: [
      "When the AI is online, your question and the last few messages of the conversation are sent to Google's Gemini API to write the answer. If Gemini is unavailable, the same text goes to Groq instead. When the AI is offline, nothing leaves this site's server and the answer comes straight from the site's own content.",
      "The site's servers do not store your questions unless you turn on sharing (see the next section). Server logs hold anonymous counts only. The conversation is kept in your own browser (local storage) so it is still there when you come back; “New chat” clears it. The job-description matcher works the same way: the text you paste is processed to extract requirements and is not saved.",
    ],
  },
  {
    id: "grid-insights",
    title: "Sharing your GRID questions (opt-in)",
    body: [
      "Under GRID's text box there is a switch: “Share my questions anonymously to improve GRID”. It is off unless you turn it on, and your choice is kept only in your browser. Turn it off at any time and nothing more is sent.",
      `While it is on, after each answer this site stores three things, so ${profile.name} can see which questions people ask, which ones GRID could not answer, and which projects people ask about: the question itself, whether it was answered, and the names of any of his projects in the answer. Before it is saved, the question is lower-cased, email addresses, links and long numbers are removed, and anything longer than 200 characters is dropped.`,
      "Nothing that identifies you is kept with it: no name, no email, no IP address, no time, no conversation, and no link between one question and the next. Questions are only counted, so the store holds a list of questions and how often each was asked. Job descriptions, messages to Vishal, drafts and tailored résumés are never shared. The counts are kept in the same Upstash Redis store as the rate limits and the whole list is deleted 90 days after the most recent shared question. Only Vishal can read them, with a private key.",
    ],
  },
  {
    id: "messages",
    title: "Messages to Vishal",
    body: [
      `If you choose to send a message to ${profile.name} from GRID (you always review it and press Send first), your name, email, the message and the page you were on are delivered to his phone through Telegram and to his inbox through email, so he can reply. They are not kept in a database on this site.`,
      "Please do not send sensitive information.",
    ],
  },
  {
    id: "live-chat",
    title: "Live chat",
    body: [
      `The “Message ${profile.name}” chat sends what you write, the name you give and the page you were on to his phone through Telegram, and keeps the conversation (your messages and his replies) on a Redis database so you can come back to it. It is deleted automatically after 30 days. Your name and message are never put in analytics.`,
      "An email address is optional. If you leave one, his reply is emailed to you when you have left the site, with a one-click link to stop. It is used for nothing else, and it is deleted with the thread.",
      "A salted hash of your IP address (never the address itself) is kept with the thread so that abuse can be blocked. Please do not share sensitive information in the chat.",
    ],
  },
  {
    id: "links",
    title: "Personal links",
    body: [
      `Some links to this site carry a code (…/?c=…) that ${profile.name} made for one company. Opening one shows a banner with the company and role he typed, and the page lights the projects most relevant to that role. Nothing from the address is ever shown, only what he typed.`,
      "It also tells him, on Telegram, that the link was opened, that the résumé was downloaded from it, or that a chat with GRID was started, so he knows which application got attention. Only the link's id and the time are recorded: no name, email or IP address. The code is kept in your tab (session storage) and removed from the address bar.",
    ],
  },
  {
    id: "wall",
    title: "Visitor wall",
    body: [
      "The footer shows how many people are on the site right now and lights one square for each. While the page is visible, your browser sends a random id made for that tab to this site every 30 seconds. It is kept for 75 seconds and then deleted, it is not a cookie, and it is not linked to your IP address or to anything about you. It stops after 30 minutes. Without the Redis database the wall simply stays dim.",
    ],
  },
  {
    id: "pixel-wall",
    title: "Pixel wall",
    body: [
      "When you place a pixel on the shared wall, only its position and colour are sent and stored. The waiting time between pixels is enforced with a salted hash of your IP address (never the address itself) that expires after two minutes and is not stored with the pixel. There are no names, text or uploads, and the wall can be cleared or switched off at any time.",
    ],
  },
  {
    id: "abuse",
    title: "Abuse protection",
    body: [
      "To stop automated abuse, requests are rate-limited using a salted hash of your IP address (never the address itself). It lives in memory or in a Redis counter and expires within minutes.",
    ],
  },
  {
    id: "device",
    title: "On your device",
    body: [
      "A few small conveniences use your browser's local storage or session storage: your GRID conversation and the width of the chat panel, your best score in the games, whether you have already tried the hero terminal, whether the intro line has played, which hidden things you have found (the footer\u2019s Collection) and the cursor or theme you picked from it, your daily puzzle streak, when you last visited and the last page you read (so the site can say what is new and offer to take you back), and whether you turned sound on (it is off unless you do). They never leave your browser and you can clear them any time.",
    ],
  },
  {
    id: "hosting",
    title: "Hosting",
    body: [
      "The site is hosted on Vercel, which keeps ordinary server logs (IP address, user agent, URL) for a limited time to run and secure the service.",
    ],
  },
];

export default function PrivacyPage() {
  return (
    <div className="container-page py-12 md:py-20">
      <JsonLd
        data={pageJsonLd("Privacy", "/privacy", [
          { name: "Home", path: "/" },
          { name: "Privacy", path: "/privacy" },
        ])}
      />
      <SectionHeader prefix="§" label="Privacy" id="privacy-label" />
      <h1 className="page-title">Privacy</h1>
      <p className="mt-3 max-w-2xl text-muted">
        This is a personal portfolio. It collects as little as it can, and this page says exactly what.
      </p>
      <div className="mt-10 max-w-3xl divide-y divide-border border-y border-border">
        {SECTIONS.map((s) => (
          <section
            key={s.id}
            id={s.id}
            aria-labelledby={`${s.id}-h`}
            className="grid gap-2 py-6 sm:grid-cols-[180px_minmax(0,1fr)] sm:gap-8"
          >
            <h2 id={`${s.id}-h`} className="font-mono text-xs tracking-[0.12em] text-muted uppercase sm:pt-1">
              {s.title}
            </h2>
            <div className="space-y-3 text-[17px] leading-relaxed text-text">
              {s.body.map((p) => (
                <p key={p}>{p}</p>
              ))}
            </div>
          </section>
        ))}
      </div>
      <p className="mt-8 text-sm text-muted">
        Questions or a request to remove something?{" "}
        <a href={`mailto:${profile.contact.email}`} className="text-link underline underline-offset-4">
          {profile.contact.email}
        </a>
        .
      </p>
    </div>
  );
}
