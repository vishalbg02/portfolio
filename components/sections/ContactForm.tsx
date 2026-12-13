"use client";

import { useEffect, useRef, useState } from "react";
import { Button } from "@/components/ui/Button";
import { track } from "@/lib/analytics";
import { copyText } from "@/lib/clipboard";
import { PUSH_LINE_MS, PUSH_RESULT, pushLines, type PushLine } from "@/lib/contact/push";
import { mailtoHref, validateContact, type ContactErrors } from "@/lib/contact/rules";
import { cursorSignal } from "@/lib/cursor/signal";
import { motionAllowed } from "@/lib/prefs";
import { play } from "@/lib/sound";
import { toast } from "@/lib/toast";
import { cn } from "@/lib/utils/cn";

type Values = { name: string; email: string; org: string; message: string; website: string };
type Status = "idle" | "sending" | "sent" | "fallback" | "error";

const EMPTY: Values = { name: "", email: "", org: "", message: "", website: "" };

const TONE: Record<PushLine["tone"], string> = {
  prompt: "text-text",
  muted: "text-muted",
  text: "text-text",
  accent: "text-accent",
};

const wait = (ms: number) => new Promise((r) => setTimeout(r, ms));

function PushLog({ lines, done, onAgain }: { lines: PushLine[]; done: boolean; onAgain: () => void }) {
  return (
    <div
      data-push={done ? "done" : "running"}
      aria-busy={!done}
      className={cn(
        "push-log rounded-card border bg-surface p-5 font-mono text-[13px] leading-relaxed",
        done ? "border-accent" : "border-border",
      )}
    >
      <ol aria-hidden="true" className="space-y-0.5">
        {lines.map((l, i) => (
          <li
            key={i}
            className={cn("push-line whitespace-pre-wrap", TONE[l.tone], l.tone === "accent" && "push-done")}
          >
            {l.tone === "accent" ? (
              <svg width="12" height="12" viewBox="0 0 12 12" className="mr-1.5 inline-block align-[-1px]">
                <path
                  className="push-check"
                  d="M2 6.4 4.8 9 10 3"
                  fill="none"
                  stroke="currentColor"
                  strokeWidth="1.8"
                  pathLength={1}
                />
              </svg>
            ) : null}
            {l.tone === "accent" ? l.text.replace(/^✓\s*/, "") : l.text}
          </li>
        ))}
        {done ? null : (
          <li className="text-muted">
            <span className="animate-blink">▍</span>
          </li>
        )}
      </ol>
      <p role="status" className={done ? "mt-4 font-sans text-text" : "sr-only"}>
        {done ? "Message sent. Thanks — I'll get back to you soon." : "Sending your message…"}
      </p>
      {done ? (
        <Button variant="ghost" size="sm" className="mt-4 font-sans" onClick={onAgain}>
          Send another
        </Button>
      ) : null}
    </div>
  );
}
const input =
  "min-h-12 w-full rounded-sm border bg-bg px-3 py-2.5 text-text placeholder:text-muted transition-colors hover:border-border-2 focus:border-accent focus:outline-none";

function Field({
  id,
  label,
  optional,
  error,
  children,
}: {
  id: string;
  label: string;
  optional?: boolean;
  error?: string;
  children: React.ReactNode;
}) {
  return (
    <div>
      <label htmlFor={id} className="mb-1.5 flex items-baseline justify-between text-sm text-text">
        {label}
        {optional ? <span className="font-mono text-xs text-muted">optional</span> : null}
      </label>
      {children}
      {error ? (
        <p id={`${id}-error`} className="mt-1.5 text-sm text-danger">
          {error}
        </p>
      ) : null}
    </div>
  );
}

export function ContactForm({ toEmail }: { toEmail: string }) {
  const [values, setValues] = useState<Values>(EMPTY);
  const [errors, setErrors] = useState<ContactErrors>({});
  const [status, setStatus] = useState<Status>("idle");
  const [note, setNote] = useState("");
  const [log, setLog] = useState<PushLine[]>([]);
  const form = useRef<HTMLFormElement>(null);
  const alive = useRef(true);

  useEffect(() => {
    alive.current = true;
    return () => {
      alive.current = false;
    };
  }, []);

  const reveal = async (lines: PushLine[], animate: boolean) => {
    if (!animate) return setLog((l) => [...l, ...lines]);
    for (const line of lines) {
      if (!alive.current) return;
      setLog((l) => [...l, line]);
      await wait(PUSH_LINE_MS);
    }
  };

  const set = (k: keyof Values) => (e: React.ChangeEvent<HTMLInputElement | HTMLTextAreaElement>) => {
    setValues((v) => ({ ...v, [k]: e.target.value }));
    if (k in errors) setErrors((er) => ({ ...er, [k]: undefined }));
  };

  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (status === "sending") return;
    const parsed = validateContact(values);
    if (!parsed.ok) {
      setErrors(parsed.errors);
      const first = (["name", "email", "message", "org"] as const).find((k) => parsed.errors[k]);
      if (first) form.current?.querySelector<HTMLElement>(`#contact-${first}`)?.focus();
      return;
    }
    setErrors({});
    setStatus("sending");
    setLog([]);
    const animate = motionAllowed();
    try {
      const [res] = await Promise.all([
        fetch("/api/contact", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify(parsed.data),
        }),
        reveal(pushLines(parsed.data), animate),
      ]);
      if (res.ok) {
        await reveal(PUSH_RESULT, animate);
        if (!alive.current) return;
        setStatus("sent");
        setValues(EMPTY);
        toast.success("Message sent");
        play("chime");
        cursorSignal({ flash: "Deployed ✓" });
        track("contact_submit", { result: "sent" });
      } else if (res.status === 400) {
        const body = (await res.json().catch(() => null)) as {
          issues?: Array<{ path: string; message: string }>;
        } | null;
        const errs: ContactErrors = {};
        for (const i of body?.issues ?? [])
          if (i.path in EMPTY && i.path !== "website") errs[i.path as keyof ContactErrors] ??= i.message;
        setErrors(errs);
        setStatus("idle");
      } else if (res.status === 429) {
        setNote(
          "Too many messages in a short time — please try again in a few minutes, or use the email above.",
        );
        setStatus("error");
        track("contact_submit", { result: "rate_limited" });
      } else {
        setStatus("fallback");
        track("contact_submit", { result: "fallback" });
      }
    } catch {
      setStatus("fallback");
      track("contact_submit", { result: "offline" });
    }
  };

  if (status === "sent" || (status === "sending" && log.length > 0)) {
    return <PushLog lines={log} done={status === "sent"} onAgain={() => setStatus("idle")} />;
  }

  if (status === "fallback") {
    const href = mailtoHref(toEmail, values);
    return (
      <div role="status" className="rounded-card border border-border bg-surface p-6">
        <p className="font-mono text-sm text-text">The form can&apos;t send right now.</p>
        <p className="mt-2 text-muted">
          Your message is safe here — send it from your own email app instead:
        </p>
        <div className="mt-4 flex flex-wrap gap-3">
          <a
            href={href}
            className="btn-fill inline-flex h-11 items-center rounded-sm border border-accent bg-accent px-4 font-medium text-bg [--fill:var(--grid-4)] motion-reduce:hover:brightness-110"
          >
            Open in my email app
          </a>
          <Button
            variant="ghost"
            onClick={async () => {
              if (await copyText(values.message)) toast.success("Message copied");
              else toast.error("Couldn't copy");
            }}
          >
            Copy message
          </Button>
          <Button variant="ghost" onClick={() => setStatus("idle")}>
            Back to form
          </Button>
        </div>
      </div>
    );
  }

  const aria = (k: keyof ContactErrors) => ({
    "aria-invalid": errors[k] ? true : undefined,
    "aria-describedby": errors[k] ? `contact-${k}-error` : undefined,
  });

  return (
    <form ref={form} noValidate onSubmit={submit} className="space-y-4" aria-label="Contact form">
      <div className="grid gap-4 sm:grid-cols-2">
        <Field id="contact-name" label="Name" error={errors.name}>
          <input
            id="contact-name"
            name="name"
            autoComplete="name"
            value={values.name}
            onChange={set("name")}
            className={cn(input, errors.name ? "border-danger" : "border-border")}
            {...aria("name")}
          />
        </Field>
        <Field id="contact-email" label="Email" error={errors.email}>
          <input
            id="contact-email"
            name="email"
            type="email"
            autoComplete="email"
            value={values.email}
            onChange={set("email")}
            className={cn(input, errors.email ? "border-danger" : "border-border")}
            {...aria("email")}
          />
        </Field>
      </div>
      <Field id="contact-org" label="Role / company" optional error={errors.org}>
        <input
          id="contact-org"
          name="org"
          autoComplete="organization"
          value={values.org}
          onChange={set("org")}
          className={cn(input, errors.org ? "border-danger" : "border-border")}
          {...aria("org")}
        />
      </Field>
      <Field id="contact-message" label="Message" error={errors.message}>
        <textarea
          id="contact-message"
          name="message"
          rows={5}
          value={values.message}
          onChange={set("message")}
          className={cn(input, "resize-y", errors.message ? "border-danger" : "border-border")}
          {...aria("message")}
        />
      </Field>

      {/* Honeypot: invisible to people and assistive tech; bots fill it. */}
      <div aria-hidden="true" className="absolute -left-[9999px] h-0 w-0 overflow-hidden">
        <label>
          Website
          <input
            tabIndex={-1}
            autoComplete="off"
            name="website"
            value={values.website}
            onChange={set("website")}
          />
        </label>
      </div>

      <div className="flex flex-wrap items-center gap-4">
        <Button
          type="submit"
          variant="solid"
          disabled={status === "sending"}
          data-cursor-magnetic=""
          className="font-mono"
        >
          <span aria-hidden="true">$</span> git push<span className="sr-only"> (send message)</span>
        </Button>
        <p role="status" className={cn("text-sm", status === "error" ? "text-danger" : "text-muted")}>
          {status === "error"
            ? note
            : "Goes to Vishal's inbox · usually replies within a few hours · Bengaluru (IST)"}
        </p>
      </div>
    </form>
  );
}
