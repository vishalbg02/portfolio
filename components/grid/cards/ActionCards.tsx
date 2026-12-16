"use client";

import { BookSlots } from "@/components/contact/BookSlots";
import { ReachLine } from "@/components/contact/ReachLine";
import { openArcade } from "@/lib/arcade/events";
import { useState } from "react";
import type { UiPart } from "@/lib/ai/protocol";
import { openLive } from "@/lib/grid/events";
import { startTour } from "@/lib/tour/events";
import { ConfirmCard } from "./ConfirmCard";
import { card, primary, quiet } from "./styles";

const where = (href: string) => {
  try {
    const u = new URL(href);
    return `${u.host}${u.pathname.replace(/\/$/, "")}`;
  } catch {
    return href;
  }
};

function BookingPreview({ href }: { href: string }) {
  const [zone] = useState(() =>
    typeof Intl === "undefined" ? null : Intl.DateTimeFormat().resolvedOptions().timeZone,
  );
  return (
    <div data-booking-preview="" className="mt-3 rounded-sm border border-border text-sm">
      <dl className="divide-y divide-border">
        {[
          ["With", "Vishal B G"],
          ["Length", "15 minutes"],
          ["Opens", where(href)],
          ...(zone ? [["Your time zone", zone.replace(/_/g, " ")]] : []),
        ].map(([k, v]) => (
          <div key={k} className="flex items-baseline justify-between gap-3 px-3 py-1.5">
            <dt className="font-mono text-[11px] tracking-[0.1em] text-muted uppercase">{k}</dt>
            <dd className="min-w-0 truncate text-right text-text">{v}</dd>
          </div>
        ))}
      </dl>
      <p className="border-t border-border px-3 py-1.5 text-xs text-muted">
        Nothing is booked until you pick a time on Cal.com.
      </p>
    </div>
  );
}

/** "Book a call": the Cal.com link when he has set one; otherwise an offer to leave a message. */
export function BookCard({ part, mailto }: { part: Extract<UiPart, { kind: "book" }>; mailto: string }) {
  const [message, setMessage] = useState(false);
  return (
    <div className="space-y-3">
      <section data-grid-card="book" aria-label="Book a call" className={`${card} p-3.5`}>
        {part.calLink ? (
          <>
            <p className="text-sm text-text">Pick a time that suits you and he&apos;ll get the invite.</p>
            <ReachLine className="mt-2" />
            <BookSlots calLink={part.calLink} compact className="mt-3" />
            <BookingPreview href={part.calLink} />
            <a href={part.calLink} target="_blank" rel="noopener noreferrer" className={`${primary} mt-3`}>
              Book a 15-minute call <span aria-hidden="true">↗</span>
              <span className="sr-only"> (opens Cal.com in a new tab)</span>
            </a>
          </>
        ) : (
          <>
            <p className="text-sm text-text">
              Online booking isn&apos;t set up yet. Leave a message with a few times that suit you and
              he&apos;ll reply.
            </p>
            <button
              type="button"
              className={`${quiet} mt-3`}
              onClick={() => setMessage(true)}
              disabled={message}
            >
              Leave a message
            </button>
          </>
        )}
      </section>
      {message ? (
        <ConfirmCard
          part={{
            kind: "confirm",
            action: "send_message",
            name: "",
            email: "",
            company: "",
            role: "",
            message: "Hi Vishal, I'd like to book a short call. Times that suit me: ",
            mailto,
          }}
        />
      ) : null}
    </div>
  );
}

/** One of his own interview answers, shown as a quote, or an honest "not written yet" with a way to ask him. */
export function InterviewCard({
  part,
  mailto,
}: {
  part: Extract<UiPart, { kind: "interview" }>;
  mailto: string;
}) {
  const [ask, setAsk] = useState(false);
  return (
    <div className="space-y-3">
      <section data-grid-card="interview" aria-label="Interview answer" className={`${card} p-3.5`}>
        <p className="font-mono text-[11px] tracking-[0.1em] text-muted uppercase">{part.question}</p>
        {part.answer ? (
          <figure className="mt-2.5">
            <blockquote className="border-l-2 border-accent pl-3 text-[15px] leading-relaxed whitespace-pre-wrap text-text">
              {part.answer}
            </blockquote>
            <figcaption className="mt-2 font-mono text-[11px] text-muted">In his own words</figcaption>
          </figure>
        ) : (
          <>
            <p className="mt-2.5 text-sm text-text">
              He hasn&apos;t written an answer to this yet, so GRID won&apos;t make one up.
            </p>
            <button type="button" className={`${quiet} mt-3`} onClick={() => setAsk(true)} disabled={ask}>
              Send him this question
            </button>
          </>
        )}
      </section>
      {ask ? (
        <ConfirmCard
          part={{
            kind: "confirm",
            action: "send_message",
            name: "",
            email: "",
            company: "",
            role: "",
            message: `Hi Vishal, a question for you: ${part.question}`,
            mailto,
          }}
        />
      ) : null}
    </div>
  );
}

/** Hand-off to the live chat: where he is right now, and a button that opens the chat starting from GRID's summary. */
export function TourCard({ part }: { part: Extract<UiPart, { kind: "tour" }> }) {
  return (
    <section data-grid-card="tour" aria-label="The 60-second tour" className={`${card} p-3.5`}>
      <p className="text-sm text-text">
        The 60-second tour: {part.stops} stops down this page, with a line about each. Esc stops it.
      </p>
      <button type="button" className={`${primary} mt-3`} onClick={() => startTour()}>
        Start the tour
      </button>
    </section>
  );
}

export function GameCard({ part }: { part: Extract<UiPart, { kind: "game" }> }) {
  const chosen = part.games.find((g) => g.id === part.game);
  return (
    <section data-grid-card="game" aria-label="The arcade" className={`${card} p-3.5`}>
      {chosen ? (
        <p className="text-sm text-text">
          {chosen.title}: {chosen.tagline.toLowerCase()}. Esc pauses it.
        </p>
      ) : (
        <ul className="space-y-1 text-sm">
          {part.games.map((g) => (
            <li key={g.id}>
              <button
                type="button"
                className="text-left text-text underline-offset-4 hover:underline"
                onClick={() => openArcade(g.id)}
              >
                {g.title}
              </button>
              <span className="text-muted"> · {g.tagline}</span>
            </li>
          ))}
        </ul>
      )}
      <button type="button" className={`${primary} mt-3`} onClick={() => openArcade(part.game)}>
        {chosen ? `Play ${chosen.title}` : "Open the arcade"}
      </button>
    </section>
  );
}

export function LiveCard({ part }: { part: Extract<UiPart, { kind: "live" }> }) {
  const text =
    part.state === "online"
      ? "He's online right now and usually answers within minutes."
      : part.state === "away"
        ? `He's away (it's ${part.time} in Bengaluru). Leave a message and your email, and he'll reply there.`
        : "Live chat isn't switched on right now, but you can leave a message and he'll reply by email.";
  return (
    <section data-grid-card="live" aria-label="Message Vishal" className={`${card} p-3.5`}>
      <p className="flex items-center gap-2 text-sm text-text">
        <span
          aria-hidden="true"
          className={`size-2 shrink-0 rounded-pill ${part.state === "online" ? "bg-accent" : "border border-muted"}`}
        />
        {text}
      </p>
      <button type="button" className={`${primary} mt-3`} onClick={() => openLive(part.summary)}>
        {part.state === "off" ? "Leave a message" : "Message Vishal"}
      </button>
      {part.summary ? (
        <p className="mt-2.5 font-mono text-[11px] text-muted">
          GRID will start your message from what you asked here.
        </p>
      ) : null}
    </section>
  );
}
