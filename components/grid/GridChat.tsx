"use client";

import { CONTACT_EMAIL } from "@/content/contact-email";
import { useCallback, useEffect, useId, useRef, useState, useSyncExternalStore, type ReactNode } from "react";
import { Button } from "@/components/ui/Button";
import { LANGS, LANG_LABEL, type Lang } from "@/lib/ai/lang";
import {
  MODE_KIT,
  MODE_LABEL,
  MODE_SUGGESTIONS,
  BRIEF_PROMPT,
  availableModes,
  type KitItem,
} from "@/lib/ai/modes";
import type { ChatMode } from "@/lib/ai/protocol";
import { inputLimit } from "@/lib/ai/agent/jd";
import { TOOL_DONE, TOOL_WORKING } from "@/lib/grid/demo";
import { gridStore, type Msg } from "@/lib/grid/store";
import { toTranscript } from "@/lib/grid/export";
import { useGridStore } from "@/lib/grid/use-store";
import { copyText } from "@/lib/clipboard";
import { toast } from "@/lib/toast";
import { unlock } from "@/lib/achievements";
import { cn } from "@/lib/utils/cn";
import { CitedAnswer } from "./Citations";
import { Trace } from "./Trace";
import { ModeKit } from "./ModeKit";
import { GridHello } from "./GridHello";
import { PartView } from "./cards/PartView";
import { GridFace, type FaceState } from "./GridFace";
import { usePresence } from "@/lib/live/use-presence";
import { useVoice } from "./voice/useVoice";
import { Waveform } from "./voice/Waveform";
import { emitFace } from "@/lib/grid/stages";
import { MOMENT_MS, momentFor, unanswered } from "@/lib/grid/moment";
import { slashMatches } from "@/lib/grid/slash";
import { NEARBY, sectionInView } from "@/lib/grid/nearby";
import {
  chooseInsights,
  insightFor,
  insightsOn,
  localStore,
  sendInsight,
  subscribeInsights,
} from "@/lib/grid/insight-shared";

/** What a screen reader hears when GRID's state changes (politely, once per change). */
const FACE_SAY: Record<FaceState, string> = {
  idle: "",
  listening: "",
  thinking: "GRID is thinking…",
  acting: "GRID is using a tool…",
  speaking: "GRID is answering…",
  found: "",
  missed: "",
};

const MODE_NOTE: Partial<Record<ChatMode, string>> = {
  offline: "Offline mode — answered straight from this site's content, no AI.",
  refusal: "I only answer questions about Vishal.",
};

/** Stops a runaway paste in the field itself; the real limit is `inputLimit`. */
const LIMITS_HARD = 7_000;

const chip =
  "inline-flex min-h-8 items-center rounded-pill border border-border px-3 text-left text-sm text-text transition-colors hover:border-accent hover:text-accent pointer-coarse:min-h-11";

export function faceFor(
  busy: boolean,
  last: Msg | undefined,
  typing: boolean,
  voice: { listening?: boolean; speaking?: boolean } = {},
  moment: "found" | "missed" | null = null,
): FaceState {
  if (voice.listening) return "listening";
  if (voice.speaking) return "speaking";
  if (!busy && moment) return moment;
  if (busy) {
    if (last?.tools.some((t) => t.state === "running")) return "acting";
    return last?.text ? "speaking" : "thinking";
  }
  return typing ? "listening" : "idle";
}

/**
 * GRID's conversation: a view over the shared store. The same component is the side sheet's body, the
 * phone's full-screen chat and the inline chat in the Ask section; they all show one conversation.
 */
export function GridChat({
  variant,
  autoFocus = false,
  controls,
  onJump,
  onLive,
}: {
  variant: "inline" | "sheet";
  autoFocus?: boolean;
  /** Extra header buttons (close, dock …) supplied by the sheet. */
  controls?: ReactNode;
  /** Called when a cited source is used, so a modal sheet can close and let the page scroll. */
  onJump?: () => void;
  /** Opens "Message Vishal" (the live chat) in the same panel. */
  onLive?: () => void;
}) {
  const { messages, mode, lang, busy, ai } = useGridStore();
  const presence = usePresence();
  const [input, setInput] = useState("");
  const [focused, setFocused] = useState(false);
  const log = useRef<HTMLDivElement>(null);
  const field = useRef<HTMLTextAreaElement>(null);
  const uid = useId();
  const last = messages.at(-1);
  const empty = messages.length === 0;
  const inline = variant === "inline";
  const limit = inputLimit(input);
  const tooLong = input.length > limit;

  useEffect(() => {
    if (autoFocus) field.current?.focus();
  }, [autoFocus]);

  // Keep the newest text in view while streaming, unless the visitor has scrolled up to read. "Stuck to the bottom"
  // is remembered from scroll events: measuring after the content grew would call a tall new card "scrolled up".
  // It never scrolls past the visitor's last question: an answer taller than the log (the brief, a job match) is read
  // from its first line, so the log holds there instead of jumping to the answer's end.
  const stuck = useRef(true);
  const held = useRef(-1); // where the log was last put, so holding at a question still counts as following
  const inner = useRef<HTMLDivElement>(null);
  const follow = useCallback(() => {
    const el = log.current;
    if (!el || !stuck.current) return;
    const bottom = el.scrollHeight - el.clientHeight;
    // the question when the newest message answers it, otherwise the newest message itself (a later reply)
    const newest = inner.current?.lastElementChild;
    const before = newest?.previousElementSibling;
    const anchor = before?.hasAttribute("data-asked") ? before : newest;
    const top = anchor
      ? anchor.getBoundingClientRect().top - el.getBoundingClientRect().top + el.scrollTop - 12
      : bottom;
    held.current = Math.max(0, Math.min(bottom, top));
    el.scrollTop = held.current;
  }, []);
  useEffect(follow, [messages, follow]);

  // Cards that load lazily (a diagram, a job match) grow after they appear: keep following the bottom while stuck to it.
  useEffect(() => {
    const content = inner.current;
    const scroller = log.current;
    if (!content || !scroller || typeof ResizeObserver === "undefined") return;
    const ro = new ResizeObserver(follow);
    ro.observe(content);
    return () => ro.disconnect();
  }, [follow]);

  const ask = (q: string) => {
    voice.stopSpeaking();
    stuck.current = true; // asking brings you to the answer
    void gridStore.send(q);
    field.current?.focus();
  };
  const [slashAt, setSlashAt] = useState(0);
  const [kitAt, setKitAt] = useState<number | null>(null);
  const [near] = useState(() =>
    variant === "sheet" && typeof window !== "undefined" ? sectionInView(document, window.innerHeight) : null,
  );
  const nearAsk = near ? NEARBY[near] : null;
  const showNear =
    Boolean(nearAsk) && !busy && !messages.some((m) => m.role === "user" && m.text === nearAsk);
  const [jdHint, setJdHint] = useState(false);
  const pick = (item: KitItem) => {
    setKitAt(null);
    if (item.ask) return ask(item.ask);
    if (item.action === "tour") return void import("@/lib/tour/events").then((m) => m.startTour());
    setJdHint(true);
    field.current?.focus();
  };
  const commands = slashMatches(input);
  const slashIndex = Math.min(slashAt, Math.max(0, commands.length - 1));
  const submit = (picked?: string) => {
    const q = picked ?? input;
    if (!q.trim() || tooLong || busy) return;
    setInput("");
    setSlashAt(0);
    setJdHint(false);
    if (q.trim().toLowerCase() === "/clear") {
      gridStore.reset();
      field.current?.focus();
      return;
    }
    if (q.trim().toLowerCase() === "/credits") unlock("credits");
    ask(q);
  };

  const download = () => {
    const blob = new Blob([toTranscript(messages, window.location.origin)], { type: "text/markdown" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = "grid-conversation.md";
    document.body.appendChild(a);
    a.click();
    a.remove();
    window.setTimeout(() => URL.revokeObjectURL(url), 1000);
  };

  // Dictation fills this same box (so what was heard is visible and editable) and is never sent by itself.
  const dictated = useRef("");
  const onTranscript = useCallback(
    (t: string) => setInput(`${dictated.current}${dictated.current && t ? " " : ""}${t}`.slice(0, 7_000)),
    [],
  );
  const voice = useVoice(lang, onTranscript);
  const wasBusy = useRef(false);
  const share = useSyncExternalStore(
    subscribeInsights,
    () => insightsOn(localStore()),
    () => false,
  );
  const { speak, speakOn } = voice;
  const [moment, setMoment] = useState<"found" | "missed" | null>(null);
  useEffect(() => {
    // Read an answer aloud the moment it finishes, only if the speaker is on. Turning the speaker on does not read the
    // previous answer: it only affects the next one.
    const finished = wasBusy.current && !busy;
    wasBusy.current = busy;
    if (!finished || !last || last.role !== "assistant") return;
    const next = momentFor(last);
    const asked = messages.at(-2);
    if (share && asked?.role === "user") {
      const payload = insightFor(
        asked.text,
        { ...last, parts: last.parts.map((p) => p.part as { kind: string; slug?: string }) },
        !unanswered(last),
      );
      if (payload) sendInsight(payload);
    }
    const show = window.setTimeout(() => setMoment(next), 0);
    const clear = window.setTimeout(() => setMoment(null), MOMENT_MS);
    if (speakOn && last.text && !last.error) speak(last.text);
    return () => {
      window.clearTimeout(show);
      window.clearTimeout(clear);
    };
  }, [busy, last, speak, speakOn, share, messages]);

  const face = faceFor(
    busy,
    last,
    focused && input.length > 0,
    { listening: voice.listening, speaking: voice.speaking },
    moment,
  );
  // every GRID face on the page (Omnibar, puck, dock, the Meet GRID stage) mirrors this one
  useEffect(() => emitFace(face), [face]);
  const small =
    "shrink-0 rounded-sm font-mono text-xs whitespace-nowrap text-muted transition-colors hover:text-text pointer-coarse:min-h-11 pointer-coarse:px-2";

  return (
    <div
      className={cn(
        "flex flex-col",
        variant === "sheet" ? "min-h-0 flex-1" : "rounded-card border border-border bg-surface",
      )}
    >
      <div className="relative flex items-center gap-3 border-b border-border px-4 py-3">
        {busy ? (
          <span aria-hidden="true" className="grid-activity">
            <span />
          </span>
        ) : null}
        <GridFace state={face} size={36} label={`GRID is ${face === "idle" ? "ready" : face}`} />
        <span aria-live="polite" aria-atomic="true" className="sr-only">
          {FACE_SAY[face]}
        </span>
        <div className="min-w-0 flex-1">
          <p className="truncate font-mono text-sm text-text">GRID</p>
          <p className="flex items-center gap-1.5 truncate font-mono text-[11px] whitespace-nowrap text-muted">
            <span
              aria-hidden="true"
              className={cn("size-1.5 rounded-pill", ai ? "bg-accent" : "border border-muted")}
            />
            <span className="max-sm:hidden">Vishal&apos;s AI · </span>
            {ai === null ? "checking…" : ai ? "online" : "offline mode"}
          </p>
        </div>
        {voice.speaking || voice.listening ? (
          <Waveform beat={voice.beat} label={voice.speaking ? "GRID is speaking" : "Listening"} />
        ) : null}
        {voice.support.speak ? (
          <button
            type="button"
            aria-pressed={voice.speakOn}
            aria-label={voice.speakOn ? "Mute spoken replies" : "Speak replies aloud"}
            title={voice.speakOn ? "Spoken replies on: press to mute" : "Speak replies aloud"}
            onClick={voice.toggleSpeak}
            className={cn(
              "inline-flex h-8 min-w-8 items-center justify-center gap-1.5 rounded-sm border px-2 font-mono text-[11px] text-muted transition-colors hover:border-border-2 hover:text-text pointer-coarse:h-11 pointer-coarse:min-w-11",
              voice.speakOn ? "border-accent text-accent" : "border-border",
            )}
          >
            <svg width="14" height="14" viewBox="0 0 14 14" fill="none" aria-hidden="true">
              <path d="M2 5h2.5L8 2.5v9L4.5 9H2z" fill="currentColor" />
              {voice.speakOn ? (
                <path d="M10 4.5c1 1.4 1 3.6 0 5" stroke="currentColor" strokeWidth="1.3" />
              ) : (
                <path d="M10 5l3 4M13 5l-3 4" stroke="currentColor" strokeWidth="1.3" />
              )}
            </svg>
            <span aria-hidden="true" className="max-sm:hidden">
              {voice.speakOn ? "Voice on" : "Voice off"}
            </span>
          </button>
        ) : null}
        {controls}
      </div>

      <div className="flex flex-wrap items-center justify-between gap-x-4 gap-y-2.5 border-b border-border px-4 py-3">
        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            disabled={busy}
            onClick={() => ask(BRIEF_PROMPT)}
            className="inline-flex min-h-8 items-center rounded-pill border border-accent px-3 font-mono text-xs whitespace-nowrap text-accent transition-colors hover:bg-accent hover:text-bg disabled:opacity-50 pointer-coarse:min-h-11"
          >
            {BRIEF_PROMPT}
          </button>
          {onLive ? (
            <button
              type="button"
              onClick={onLive}
              className="inline-flex min-h-8 items-center gap-2 rounded-pill border border-border-2 px-3 font-mono text-xs whitespace-nowrap text-text transition-colors hover:border-accent hover:text-accent pointer-coarse:min-h-11"
            >
              <span
                aria-hidden="true"
                className={cn(
                  "size-2 rounded-pill",
                  presence?.configured && presence.state === "online" ? "bg-accent" : "border border-muted",
                )}
              />
              Message Vishal
              <span className="sr-only">
                {presence?.configured ? `: ${presence.state === "online" ? "online" : "away"}` : ""}
              </span>
            </button>
          ) : null}
        </div>
        <div
          role="group"
          aria-label="Mode"
          className="inline-flex max-w-full items-center gap-0.5 overflow-x-auto rounded-pill border border-border p-0.5"
        >
          {availableModes().map((m) => (
            <button
              key={m}
              type="button"
              aria-pressed={mode === m}
              onClick={() => {
                gridStore.setMode(m);
                setKitAt(empty || m === "default" ? null : messages.length);
              }}
              className={cn(
                "inline-flex min-h-7 shrink-0 items-center rounded-pill px-3 font-mono text-xs whitespace-nowrap transition-colors pointer-coarse:min-h-11",
                mode === m ? "bg-surface-2 text-text" : "text-muted hover:text-text",
              )}
            >
              {MODE_LABEL[m]}
            </button>
          ))}
        </div>
      </div>

      <div
        ref={log}
        onScroll={(e) => {
          const el = e.currentTarget;
          stuck.current =
            el.scrollHeight - el.scrollTop - el.clientHeight < 80 ||
            Math.abs(el.scrollTop - held.current) < 4;
        }}
        role="log"
        aria-live="polite"
        aria-relevant="additions text"
        aria-label="Conversation with GRID"
        className={cn(
          "overflow-y-auto px-4 py-4",
          // inline, the log has one fixed height whatever it holds, so the section never moves as a chat runs
          variant === "sheet" ? "min-h-0 flex-1" : "h-[360px]",
        )}
      >
        <div ref={inner} className={cn("space-y-5", inline && "mx-auto max-w-[720px]")}>
          {empty ? (
            <div className="space-y-4">
              <GridHello />
              <p className="text-sm text-muted">
                I&apos;m GRID, Vishal&apos;s AI. Ask about his work, skills or experience (answers come only
                from this site, with sources), or ask me to show you something: a project, an architecture
                diagram, where he used a skill. Paste a job description and I&apos;ll match it.
              </p>
              <ModeKit mode={mode} onPick={pick} disabled={busy} />
              <ul
                className={cn(inline ? "grid gap-2 sm:grid-cols-2" : "flex flex-wrap gap-2")}
                aria-label="Suggested questions"
              >
                {(MODE_KIT[mode] ? [] : MODE_SUGGESTIONS[mode]).map((s) => (
                  <li key={s}>
                    <button
                      type="button"
                      onClick={() => ask(s)}
                      className={cn(chip, inline && "min-h-11 w-full rounded-card px-3.5 py-2 leading-snug")}
                    >
                      {s}
                    </button>
                  </li>
                ))}
              </ul>
              {inline ? (
                <p className="font-mono text-[11px] text-muted max-sm:hidden pointer-coarse:hidden">
                  Press <kbd className="font-mono text-text">/</kbd> anywhere to ask.
                </p>
              ) : null}
            </div>
          ) : null}

          {messages.map((m, i) => {
            if (m.role === "user")
              return (
                <div key={m.id} data-asked="" className="flex justify-end">
                  <p className="max-w-[85%] rounded-card border border-border bg-surface-2 px-3.5 py-2.5 text-[15px] whitespace-pre-wrap text-text">
                    {m.text}
                  </p>
                </div>
              );
            const live = i === messages.length - 1 && busy;
            return (
              <div key={m.id} className="flex max-w-[98%] items-start gap-2.5" aria-busy={m.pending}>
                <GridFace
                  state={live ? face : "idle"}
                  still={!live}
                  size={24}
                  className="mt-0.5 max-sm:hidden"
                />
                <div className="min-w-0 flex-1 space-y-3">
                  {m.trace ? <Trace trace={m.trace} /> : null}
                  {m.tools.map((t) =>
                    t.state === "running" ? (
                      <p key={t.id} role="status" className="font-mono text-xs text-muted">
                        <span aria-hidden="true" className="mr-2 text-accent">
                          ▸
                        </span>
                        {TOOL_WORKING[t.name]}
                        <span className="animate-blink">…</span>
                      </p>
                    ) : t.state === "done" ? (
                      <p key={t.id} className="font-mono text-[11px] text-muted">
                        <span aria-hidden="true" className="mr-2 text-accent">
                          ✓
                        </span>
                        {TOOL_DONE[t.name]}
                      </p>
                    ) : null,
                  )}
                  {m.parts.map((p, j) => (
                    <div key={p.id} className="grid-card-in" style={{ ["--i" as string]: j }}>
                      <PartView
                        part={p.part}
                        done={p.done}
                        onResolve={(d) => gridStore.resolvePart(m.id, p.id, d)}
                        onAsk={busy ? undefined : ask}
                      />
                    </div>
                  ))}
                  {m.pending &&
                  !m.text &&
                  m.tools.every((t) => t.state !== "running") &&
                  m.parts.length === 0 ? (
                    <p className={m.trace ? "sr-only" : "font-mono text-sm text-muted"} role="status">
                      Thinking<span className="animate-blink">…</span>
                    </p>
                  ) : m.text ? (
                    <CitedAnswer
                      text={m.text}
                      sources={m.sources}
                      streaming={Boolean(m.pending)}
                      onJump={onJump}
                    />
                  ) : null}
                  {m.mode && MODE_NOTE[m.mode] ? (
                    <p className="font-mono text-[11px] text-muted">{MODE_NOTE[m.mode]}</p>
                  ) : null}
                  {m.error ? (
                    <p role="alert" className="text-sm text-danger">
                      {m.error}{" "}
                      <a href={`mailto:${CONTACT_EMAIL}`} className="text-link underline underline-offset-4">
                        Or email him directly
                      </a>
                    </p>
                  ) : null}
                  {m.text && !m.pending && !m.error ? (
                    <button
                      type="button"
                      onClick={async () =>
                        (await copyText(m.text)) ? toast.success("Copied") : toast.error("Couldn't copy")
                      }
                      className={cn(small, "-ml-1 inline-flex items-center gap-1.5 px-1")}
                    >
                      <svg width="12" height="12" viewBox="0 0 12 12" fill="none" aria-hidden="true">
                        <rect x="4" y="4" width="7" height="7" rx="1" stroke="currentColor" />
                        <path
                          d="M8 4V2.5A1.5 1.5 0 0 0 6.5 1h-4A1.5 1.5 0 0 0 1 2.5v4A1.5 1.5 0 0 0 2.5 8H4"
                          stroke="currentColor"
                        />
                      </svg>
                      Copy answer
                    </button>
                  ) : null}
                  {i === messages.length - 1 && !busy && !m.error && unanswered(m) && messages[i - 1] ? (
                    <div
                      data-grid-card="unknown"
                      className="flex flex-wrap items-center gap-3 rounded-card border border-border bg-bg px-3.5 py-3"
                    >
                      <p className="text-sm text-text">I don&apos;t know that one. Want to ask Vishal?</p>
                      <button
                        type="button"
                        onClick={() => ask(`Send Vishal this question: ${messages[i - 1]!.text}`)}
                        className={chip}
                      >
                        Ask Vishal this
                      </button>
                    </div>
                  ) : null}
                  {i === messages.length - 1 && !busy && m.followups.length > 0 ? (
                    <ul className="flex flex-wrap gap-2 pt-1" aria-label="Suggested follow-ups">
                      {m.followups.map((f) => (
                        <li key={f}>
                          <button type="button" onClick={() => ask(f)} className={chip}>
                            {f}
                          </button>
                        </li>
                      ))}
                    </ul>
                  ) : null}
                </div>
              </div>
            );
          })}
          {!empty && kitAt === messages.length && !busy ? <ModeKit mode={mode} onPick={pick} /> : null}
        </div>
      </div>

      {showNear ? (
        <p
          data-nearby={near}
          className="flex flex-wrap items-center gap-x-2 gap-y-1 border-t border-border px-4 pt-2.5 text-xs text-muted"
        >
          <span>While you&apos;re here:</span>
          <button
            type="button"
            onClick={() => ask(nearAsk!)}
            className="min-h-6 text-left text-link underline-offset-4 hover:underline"
          >
            {nearAsk}
          </button>
        </p>
      ) : null}
      <form
        className={cn("relative p-3", !showNear && "border-t border-border")}
        onSubmit={(e) => {
          e.preventDefault();
          submit();
        }}
      >
        <label htmlFor={`${uid}-in`} className="sr-only">
          Ask GRID
        </label>
        {commands.length ? (
          <ul
            id={`${uid}-slash`}
            role="listbox"
            aria-label="Commands"
            data-slash-menu=""
            className="demo-in absolute inset-x-3 bottom-full mb-2 overflow-hidden rounded-card border border-border bg-surface py-1"
          >
            {commands.map((c, i) => (
              <li
                key={c.name}
                id={`${uid}-slash-${i}`}
                role="option"
                aria-selected={i === slashIndex}
                onPointerDown={(e) => {
                  e.preventDefault();
                  submit(c.name);
                }}
                onPointerEnter={() => setSlashAt(i)}
                className={cn(
                  "flex min-h-10 cursor-pointer items-baseline gap-3 px-3 py-2 text-sm",
                  i === slashIndex ? "bg-surface-2 text-text" : "text-muted",
                )}
              >
                <span className="font-mono text-accent">{c.name}</span>
                <span>{c.hint}</span>
              </li>
            ))}
          </ul>
        ) : null}
        <div className="flex items-end gap-2 rounded-card border border-border bg-bg p-2 transition-colors focus-within:border-accent hover:border-border-2 focus-within:hover:border-accent">
          <textarea
            id={`${uid}-in`}
            ref={field}
            value={input}
            rows={2}
            maxLength={LIMITS_HARD}
            placeholder={
              jdHint ? "Paste the job description here…" : "Ask about his work, or paste a job description…"
            }
            aria-describedby={`${uid}-hint`}
            role={commands.length ? "combobox" : undefined}
            aria-expanded={commands.length ? true : undefined}
            aria-controls={commands.length ? `${uid}-slash` : undefined}
            aria-activedescendant={commands.length ? `${uid}-slash-${slashIndex}` : undefined}
            onFocus={() => setFocused(true)}
            onBlur={() => setFocused(false)}
            onChange={(e) => setInput(e.target.value)}
            onKeyDown={(e) => {
              if (commands.length && (e.key === "ArrowDown" || e.key === "ArrowUp")) {
                e.preventDefault();
                const step = e.key === "ArrowDown" ? 1 : -1;
                setSlashAt((slashIndex + step + commands.length) % commands.length);
                return;
              }
              if (commands.length && e.key === "Tab" && !e.shiftKey) {
                e.preventDefault();
                setInput(commands[slashIndex]!.name);
                return;
              }
              if (e.key === "Enter" && !e.shiftKey && !e.nativeEvent.isComposing) {
                e.preventDefault();
                submit(commands.length ? commands[slashIndex]!.name : undefined);
              }
            }}
            className="min-h-11 flex-1 resize-none bg-transparent px-2 py-2 text-[15px] text-text placeholder:text-muted focus:outline-none"
          />
          {voice.support.listen ? (
            <button
              type="button"
              aria-pressed={voice.listening}
              aria-label={voice.listening ? "Stop dictation" : "Speak your question"}
              title={voice.listening ? "Listening: press to stop" : "Speak your question"}
              onClick={() => {
                if (voice.listening) voice.stopListening();
                else {
                  dictated.current = input.trim();
                  voice.startListening();
                }
              }}
              className={cn(
                "inline-flex size-11 shrink-0 items-center justify-center rounded-sm border transition-colors",
                voice.listening
                  ? "border-accent text-accent"
                  : "border-transparent text-muted hover:border-border-2 hover:text-text",
              )}
            >
              <svg width="16" height="16" viewBox="0 0 16 16" fill="none" aria-hidden="true">
                <rect
                  x="6"
                  y="1.5"
                  width="4"
                  height="8"
                  rx="2"
                  fill={voice.listening ? "currentColor" : "none"}
                  stroke="currentColor"
                  strokeWidth="1.3"
                />
                <path d="M3.5 7.5a4.5 4.5 0 0 0 9 0M8 12v2.5" stroke="currentColor" strokeWidth="1.3" />
              </svg>
            </button>
          ) : null}
          {busy ? (
            <Button variant="ghost" onClick={() => gridStore.stop()} aria-label="Stop generating">
              Stop
            </Button>
          ) : (
            <Button type="submit" variant="solid" disabled={!input.trim() || tooLong}>
              Ask
            </Button>
          )}
        </div>
        {voice.listening || voice.speaking || voice.note ? (
          <p role="status" className="mt-2 font-mono text-[11px] text-muted">
            {voice.listening
              ? "Listening… press the microphone to stop. Check the text, then send."
              : voice.speaking
                ? "Speaking. Press the speaker to mute."
                : voice.note}
          </p>
        ) : null}
        <div className="mt-2 flex flex-wrap items-center justify-between gap-x-4 gap-y-1.5">
          <p
            id={`${uid}-hint`}
            className={cn(
              "font-mono text-[11px]",
              tooLong ? "text-danger" : "text-muted max-sm:hidden pointer-coarse:hidden",
            )}
          >
            {tooLong
              ? `Too long: ${input.length}/${limit} characters.`
              : input.length > limit - 200
                ? `${input.length}/${limit}`
                : "Enter to send · Shift+Enter for a new line"}
          </p>
          <span className="flex items-center gap-3 max-sm:w-full max-sm:justify-between">
            <label className="flex items-center gap-1.5 font-mono text-[11px] text-muted">
              Reply in
              <select
                aria-label="Reply language"
                value={lang}
                onChange={(e) => gridStore.setLang(e.target.value as Lang)}
                className="min-h-7 cursor-pointer rounded-sm border border-border bg-bg px-1.5 font-mono text-[11px] text-text hover:border-border-2 focus-visible:border-accent pointer-coarse:min-h-11"
              >
                {LANGS.map((l) => (
                  <option key={l} value={l} lang={l === "kn" ? "kn" : l === "hi" ? "hi" : undefined}>
                    {LANG_LABEL[l]}
                  </option>
                ))}
              </select>
            </label>
            {messages.length > 0 ? (
              <span className="flex items-center gap-3">
                <button type="button" onClick={download} className={small}>
                  Export
                </button>
                <button
                  type="button"
                  onClick={() => {
                    voice.stopSpeaking();
                    gridStore.reset();
                    setInput("");
                  }}
                  className={small}
                >
                  New chat
                </button>
              </span>
            ) : null}
          </span>
        </div>
        <p className="mt-1.5 flex items-center gap-x-3 text-[11px] whitespace-nowrap text-muted">
          <button
            type="button"
            role="switch"
            aria-checked={share}
            data-insights={share ? "on" : "off"}
            onClick={() => chooseInsights(!share)}
            className="inline-flex min-h-6 items-center gap-1.5 text-left hover:text-text pointer-coarse:min-h-11"
          >
            <span
              aria-hidden="true"
              className={cn(
                "inline-grid size-3.5 shrink-0 place-items-center rounded-[3px] border",
                share ? "border-accent bg-accent text-bg" : "border-border-2",
              )}
            >
              {share ? (
                <svg width="9" height="9" viewBox="0 0 10 10">
                  <path d="M1.5 5.2 4 7.6 8.5 2.4" fill="none" stroke="currentColor" strokeWidth="1.8" />
                </svg>
              ) : null}
            </span>
            Share my questions anonymously
          </button>
          <a
            href="/privacy#grid-insights"
            className="inline-flex min-h-6 items-center text-link underline underline-offset-2 pointer-coarse:min-h-11"
          >
            What is kept
          </a>
        </p>
      </form>
    </div>
  );
}
