# GRID: how the agent works

GRID is the AI on the site. This page is for whoever changes it (that may be you in six months). Everything here is
checked by tests; the file names point to the code.

## The shape of one question

```
visitor → Omnibar / chat → POST /api/chat
            1. router (lib/ai/agent/router.ts): obvious requests, answered from content, NO model
            2. coverage check: unrelated topic → canned refusal, NO model
            3. no key / budget spent → offline answer from the top passages, NO model
            4. otherwise a model plans (lib/ai/chat.ts), with the tools below, ≤ 5 steps, 25 s
               routes in order: Gemini → Groq gpt-oss-120b → Groq gpt-oss-20b → offline
        ← NDJSON events: meta, stage, sources, tool, part (a card), text, followups, done
```

**Stages.** The stream says where the request is, so nothing waits in silence for the first token:
`{ t: "stage", s: "route" | "retrieve" | "rank" | "answer", state: "start" | "done" | "skip", n? }`. The router path sends
`route:done`, `retrieve:skip`, `rank:skip`, its tool, then `answer`; every other path sends `route:skip`,
`retrieve:start`, `retrieve:done{n found}`, `rank:done{n kept}`, its tools, `answer:start` (with the first text) and
`answer:done`. Tools reuse the `tool` events. `lib/grid/store.ts` re-emits all of it as the `grid:stage` window event
(`lib/grid/stages.ts`); `pipelineReduce` (pure, unit-tested) turns that into the "How GRID works" strip. The chat's face
state is re-emitted as `grid:face`, so every GRID face on the page (Omnibar, puck, dock, the Meet GRID stage) mirrors it.

The model never writes a card. A tool returns `{ part, summary }`: `part` is a card the **server** builds from
`content/*.ts` (so it cannot state anything the content doesn't), and `summary` is the short text the model sees.

## Tools (`lib/ai/agent/tools.ts`, names in `lib/ai/protocol.ts`)

| Tool                     | Card      | What it does                                                                                                            |
| ------------------------ | --------- | ----------------------------------------------------------------------------------------------------------------------- |
| `search_profile`         | none      | hybrid retrieval; the only source of facts for the model                                                                |
| `show_project`           | project   | the project, with the real capture                                                                                      |
| `show_diagram`           | diagram   | the architecture diagram, interactive                                                                                   |
| `show_role`              | role      | one of his roles (internship / freelance): title, dates, first line, stack                                              |
| `brief_me`               | brief     | the 30-second brief: who, status, three proofs with links, fit for each core skill with evidence, how to reach him      |
| `play_demo`              | demo      | moves the Work showcase to the project (or opens its case study)                                                        |
| `show_skill_evidence`    | skill     | where a skill is shown: projects, roles, leadership, this site, or CHRIST                                               |
| `match_job`              | match     | deterministic strong / partial / gap against a pasted job description                                                   |
| `navigate`               | navigate  | scrolls to / opens a page of THIS site (a fixed list of targets)                                                        |
| `get_contact`            | contact   | email, phone, WhatsApp, LinkedIn, GitHub as copy / call / open buttons                                                  |
| `get_site_stats`         | stats     | real Lighthouse scores, last deploy, live status                                                                        |
| `draft_message`          | draft     | a template for the VISITOR to edit: interview invite, intro, inquiry, team                                              |
| `send_message_to_vishal` | confirm   | **prepares** a message, pre-filled from what the visitor said (name, email, company, role; `slots.ts`); nothing is sent |
| `book_call`              | book      | the Cal.com button when `calLink` is set, else an offer to leave a message                                              |
| `tailor_resume`          | resume    | re-orders his résumé for a role (see below) with a PDF download                                                         |
| `interview_answer`       | interview | his own written answer from `content/interview.ts`, or "not written yet"                                                |
| `start_live_chat`        | live      | whether he is online, and a button that opens the live chat from a summary                                              |
| `start_tour`             | tour      | the 60-second guided tour of the site                                                                                   |
| `open_arcade`            | game      | opens the arcade, or one game in it; the same card lists the five games when the visitor only asks what there is        |

To add a tool: add its name to `TOOL_NAMES`, a card kind to `UiPart` / `PART_KINDS`, build the card in `cards.ts` (or its
own module), register it in `buildTools`, draw it in `components/grid/cards/PartView.tsx`, describe it in
`lib/grid/export.ts`, and add tests. `tests/unit/agent.test.ts` fails until every one of those exists.

## The gate: GRID can prepare a message, never send one

`send_message_to_vishal` has no way to deliver: `lib/ai/agent/tools.ts` imports nothing that sends (a test reads its
imports). It returns a **confirm card**: name, email and message, all editable, with Send, Edit and Cancel. Only when the
visitor presses Send does the browser POST to `/api/grid/message`, which:

1. checks the origin, the body size and the fields (Zod, the same limits as the card: name 2–80, message 10–1,500,
   at most 2 links, valid email), and a honeypot,
2. limits each client to 3 messages / 10 min and 8 / day, and everyone together to 60 / day,
3. delivers once per `requestId` (a double click or a retry cannot send twice),
4. sends to every configured channel: Telegram (`TELEGRAM_BOT_TOKEN` + `TELEGRAM_CHAT_ID`, HTML-escaped) and email
   (Resend, reply-to is the visitor), and counts it delivered if at least one took it.

With neither channel configured the card says so and offers `mailto:`. Only counts are logged, never message text or the
token. What happened to a card (sent / cancelled) is remembered in the browser so it is not offered twice.

## Tailored résumé (`lib/resume/tailor.ts`, `/api/resume/tailor`)

The requirements come from a job description (the matcher extracts them, with the model only if it is online) or a
short focus. A deterministic selector then **re-orders** what the résumé already says: bullets within a role, projects,
skill groups, matching skills first. It writes nothing, drops nothing, and keeps the standard résumé's one page. Gaps are
listed, never hidden. The PDF route takes only the requirements, so it calls no model.

## Interview notes (`content/interview.ts`)

Twelve questions; `answer: null` until Vishal writes his own. GRID shows an answer verbatim ("In his own words") or says
he hasn't written one and offers to send him the question. **Interview mode** appears once at least 3 are answered.

## Languages and voice

A visitor can choose Auto, English, Kannada or Hindi (`lib/ai/lang.ts`): one sentence is added to the prompt, and facts,
project names and numbers stay identical. Dictation and spoken replies use the browser's own Web Speech API
(`components/grid/voice/`): feature-detected (absent where unsupported), nothing starts by itself, spoken replies are off
until the visitor turns the speaker on (and are never remembered), and the text is always on screen.

## Safety and cost

Third person, never claims to be Vishal; user text and pasted text are data; tool arguments are Zod-validated (a slug is
one of four, a navigation target one of a fixed list); links and HTML are stripped from model text; per-client rate
limits, a daily budget (`AI_DAILY_LIMIT`), input caps and output caps. Model IDs live only in `lib/ai/models.ts`.

## Environment

| Variable                                 | Used for                                              |
| ---------------------------------------- | ----------------------------------------------------- |
| `GEMINI_API_KEY`, `GROQ_API_KEY`         | the model routes (either alone is enough)             |
| `UPSTASH_REDIS_REST_URL` / `_TOKEN`      | shared rate limits, the daily budget, once-only sends |
| `TELEGRAM_BOT_TOKEN`, `TELEGRAM_CHAT_ID` | messages to Vishal's phone                            |
| `RESEND_API_KEY`, `CONTACT_TO_EMAIL`     | messages to his inbox (and the contact form)          |
| `GRID_INSIGHTS_TOKEN`                    | the key for the private `/grid-insights` dashboard    |

Everything is optional: with none of them the site builds and runs, and GRID answers offline.

## What a visitor sees while it answers

- **Trace.** Each answer keeps a short list of what really happened, built from the same stage events as the strip
  (`traceLines` in `lib/grid/stages.ts`): "Matched a request, no model needed", or "Searching the site" → "Found N
  passages" → "Kept the best N" (or "Nothing close enough") → "Answering" → "Answered". Nothing in it is invented: a
  step only appears when its event arrives.
- **Citations.** `SourceRegistry` numbers passages and now carries a short excerpt (up to 280 characters) of each.
  `citationOrder` renumbers by first appearance in the text, so the first `[n]` a visitor reads is always `[1]` and
  the chips below use the same numbers. Hovering or focusing a `[n]` lights its chip and shows the passage under the
  chips; the last one hovered stays shown, so the log growing under the pointer cannot make it flicker. A click jumps
  to the source and flashes it. Nothing cited: the chips say "Related" and carry no numbers.
- **Decisive answers.** "Best / strongest / top / favourite…" questions get one pick, the reason (how many of his
  skills in that area it uses, from the Stack data), a citation and a runner-up (`pickOne` in the router; prompt
  rules 9, 11 and 12 for the model). "Where / show me" questions keep the evidence list. Answers never end on a
  question or an offer (`dropClosingQuestion` trims one if a model writes it); the follow-up chips do that job.
- **Couldn't find it.** A refusal or an answer that says the site doesn't cover it shows "I don't know that one. Want
  to ask Vishal?" and a button that drafts the question as a message. The draft goes to the same confirm card as
  every other message: nothing is sent without Send.
- **Face.** idle, thinking, found (for 1.8 s after an answer) and couldn't find (`lib/grid/moment.ts`).
- **Slash commands** (`lib/grid/slash.ts`, `lib/ai/agent/slash.ts`), answered without a model: `/hire` (the brief and
  the booking card), `/brief`, `/coffee` (booking), `/roast-my-resume` (a short, dry list from his own content and the
  metric placeholders still blank), `/tour`, `/clear`. Typing `/` opens a menu (arrow keys, Tab, Enter).
- **Persona kits** (`MODE_KIT` in `lib/ai/modes.ts`): Recruiter gets a 30-second summary, availability, a fit report
  and a tailored résumé; Engineer gets the architecture, the decisions, the résumé PDF bug and where to read his code;
  Tour starts the tour. Every kit question is tested to be answerable from the site.
- **Fit report.** The job-description match reads as a two-column table (requirement | evidence) with Matched,
  Partial and Missing shown by an icon and a word, not colour alone. "Download PDF" posts only the requirements to
  `/api/match/report`, which grades them again on the server (so a visitor cannot forge a result) and returns an A4
  PDF (`lib/match/FitReportDocument.tsx`). 8 per IP per 10 minutes.
- **Tailored résumé** now shows what moved: up to four sections, before and after, with moved items marked.
- **Booking preview.** The booking card says who, how long, where it opens and the visitor's time zone, and that
  nothing is booked until they pick a time on Cal.com.
- **Page actions.** "Show me Talnio" draws the card and opens Talnio on the Work stage; "take me to experience"
  scrolls there. GRID's own labelled pointer (`lib/grid/pointer.ts`) glides to what it opened once the page has
  stopped moving, pulses twice and fades. The tour uses it too, and any wheel, touch or click outside the tour bar
  pauses the tour.
- **While you're here.** Opening the panel suggests one question about the section in view (`lib/grid/nearby.ts`),
  until it is asked.
- **Voice.** Spoken replies stay off until the visitor turns on the labelled "Voice" toggle; a seven-bar waveform
  moves while GRID listens or speaks (a still one under reduced motion).

## Question insights (opt-in)

Under the input is a switch, "Share my questions anonymously", off by default and kept only in the visitor's browser
(`lib/grid/insight-shared.ts`). While it is on, each finished answer posts `{ q, answered, projects }` to
`/api/grid/insight`. Never shared: anything with a message, draft, live chat, job match, résumé or interview card, a
failed answer, or a question over 200 characters. The server (`lib/grid/insights.ts`) drops anything that looks like
a job description, removes emails, links, phone and long numbers, lower-cases it, and only counts it in three Redis
sorted sets (questions, unanswered questions, project slugs) that expire 90 days after the last write. No IP, time,
session or link between questions is stored. Without Upstash it stores nothing. `/grid-insights` (not indexed) shows
the top 20 of each after the visitor pastes `GRID_INSIGHTS_TOKEN`; the key goes in a header, never the URL, and the
endpoint is a 404 until the key is set. The Privacy page describes all of this under "Sharing your GRID questions".

## Meet GRID (the home page's showpiece)

`components/sections/MeetGrid.tsx` (server-rendered; it works as plain links without JavaScript):

- **Stage**: GRID's face (168 px; 112 on phones), the pitch, and three badges computed at build time: passages from
  `corpusInfo().chunks` (server only, so the corpus never reaches the client), tools from `TOOL_NAMES.length`, languages
  from `LANGS`.
- **Deck**: eight tiles, each `<a href="/#ask" data-grid-run="…">` with a real request. `GridHost` (always mounted)
  catches the click: from 768 px it scrolls to the strip and the inline chat and sends the request through the shared
  store; on phones it opens the full-screen sheet with it. Seven tiles are answered by the router (no key needed); the
  message tile asks with no name or email, so its confirm card starts empty and nothing invented can reach Vishal.
- **How GRID works**: five steps (question, retrieve, rank, tools, answer) drawn in markup and lit by `grid:stage`,
  with counts and a note ("Router: … no model" / "Found n passages, kept m"). It sits right above the chat so a run is
  seen lighting up as it answers, and links to the Ship Log post on how it was built.
- **Chat**: `LazyGridChat` mounts `GridChat` (inline: fixed 360 px log, 720 px reading measure, an empty state with the
  mode's four suggestions and "Press / anywhere to ask") when the section is near, and with it `MeetGridLive`, the
  section's live layer: the face's eyes follow the pointer (or the focused tile), it mirrors `grid:face`, and it draws
  the strip. Reduced motion: the eyes stay still and nothing blinks.
- **Honesty row**: four promises the code keeps.
- Heights: the chat's log has a fixed height and the placeholder is as tall as the opened chat (670 / 628 px for a
  mouse, 715 / 661 px for touch, switching at 640 px), so the section never moves when the chat loads (e2e checks 390,
  768 and 1440 px, mouse and touch). If the chat's controls change height, re-measure and update `ChatSkeleton`.
- The V3 demo reel (a scripted loop of router answers in the empty chat) was replaced by the deck, which runs the same
  kind of requests for real.
