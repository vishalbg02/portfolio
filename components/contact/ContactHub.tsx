"use client";

import Image from "next/image";
import { useRef, useState } from "react";
import { BookSlots } from "./BookSlots";
import { ReachLine } from "./ReachLine";
import { ShareLink } from "./ShareLink";
import { ContactForm } from "@/components/sections/ContactForm";
import { contact } from "@/content/contact";
import { CONTACT_PATH, type ContactTab, type ContactTopic } from "@/lib/contact/panel";
import { VCARD_FILENAME, VCARD_PATH } from "@/lib/contact/vcard-path";
import { resumeHref } from "@/lib/site";
import { cn } from "@/lib/utils/cn";

const TABS: Array<{ id: ContactTab; label: string }> = [
  { id: "message", label: "Send a message" },
  { id: "book", label: "Book a 15-min call" },
];

const WHATSAPP_HELLO = "Hi Vishal, I came across your portfolio and wanted to say hello.";

const tile =
  "flex min-h-12 items-center justify-between gap-2 rounded-sm border border-border px-3 text-sm text-text transition-colors hover:border-border-2";

export type HubProps = {
  idPrefix: string;
  tab?: ContactTab;
  topic?: ContactTopic;
  message?: string;
  showQr?: boolean;
};

export function ContactHub({
  idPrefix,
  tab: initialTab = "message",
  topic,
  message,
  showQr = false,
}: HubProps) {
  const [tab, setTab] = useState<ContactTab>(contact.calLink ? initialTab : "message");
  const tabs = contact.calLink ? TABS : TABS.slice(0, 1);
  const refs = useRef<Record<string, HTMLButtonElement | null>>({});
  const whatsapp = `${contact.whatsapp}?text=${encodeURIComponent(WHATSAPP_HELLO)}`;

  const onKey = (e: React.KeyboardEvent) => {
    if (e.key !== "ArrowRight" && e.key !== "ArrowLeft") return;
    e.preventDefault();
    const i = tabs.findIndex((t) => t.id === tab);
    const next = tabs[(i + (e.key === "ArrowRight" ? 1 : tabs.length - 1)) % tabs.length]!;
    setTab(next.id);
    refs.current[next.id]?.focus();
  };

  const links: Array<{ label: string; detail: string; href: string; external?: boolean; download?: string }> =
    [
      { label: "Email", detail: contact.email, href: `mailto:${contact.email}` },
      { label: "WhatsApp", detail: contact.phone, href: whatsapp, external: true },
      { label: "LinkedIn", detail: "Profile", href: contact.linkedin, external: true },
      {
        label: "GitHub",
        detail: contact.github.replace(/^https?:\/\/(www\.)?/, ""),
        href: contact.github,
        external: true,
      },
      { label: "Résumé", detail: "PDF", href: resumeHref, download: "Vishal-B-G-Resume.pdf" },
      { label: "Save contact", detail: "vCard", href: VCARD_PATH, download: VCARD_FILENAME },
    ];

  return (
    <div className="flex flex-col gap-5" data-testid="contact-hub">
      <ReachLine />
      {tabs.length > 1 ? (
        <div
          role="tablist"
          aria-label="Ways to talk"
          className="flex gap-1 rounded-sm border border-border p-1"
          onKeyDown={onKey}
        >
          {tabs.map((t) => (
            <button
              key={t.id}
              ref={(el) => {
                refs.current[t.id] = el;
              }}
              id={`${idPrefix}-tab-${t.id}`}
              role="tab"
              type="button"
              aria-selected={tab === t.id}
              aria-controls={`${idPrefix}-panel-${t.id}`}
              tabIndex={tab === t.id ? 0 : -1}
              onClick={() => setTab(t.id)}
              className={cn(
                "min-h-10 flex-1 rounded-[3px] border px-3 text-sm transition-colors pointer-coarse:min-h-11",
                tab === t.id
                  ? "border-accent bg-surface-2 text-text"
                  : "border-transparent text-muted hover:text-text",
              )}
            >
              {t.label}
            </button>
          ))}
        </div>
      ) : null}
      <div
        role={tabs.length > 1 ? "tabpanel" : undefined}
        id={`${idPrefix}-panel-${tab}`}
        aria-labelledby={tabs.length > 1 ? `${idPrefix}-tab-${tab}` : undefined}
      >
        {tab === "book" && contact.calLink ? (
          <BookSlots calLink={contact.calLink} />
        ) : (
          <ContactForm
            toEmail={contact.email}
            idPrefix={idPrefix}
            initialTopic={topic}
            initialMessage={message}
            compact
          />
        )}
      </div>
      <section aria-labelledby={`${idPrefix}-other`}>
        <h3
          id={`${idPrefix}-other`}
          className="mb-2 font-mono text-xs tracking-[0.12em] text-muted uppercase"
        >
          Or reach him directly
        </h3>
        <ul className="grid grid-cols-2 gap-2">
          {links.map((l) => (
            <li key={l.label}>
              <a
                href={l.href}
                className={tile}
                {...(l.external ? { target: "_blank", rel: "noopener noreferrer" } : {})}
                {...(l.download ? { download: l.download } : {})}
              >
                <span className="flex min-w-0 flex-col py-1.5">
                  <span>{l.label}</span>
                  <span className="truncate font-mono text-[11px] text-muted">{l.detail}</span>
                </span>
                <span aria-hidden="true" className="text-muted">
                  {l.download ? "↓" : l.external ? "↗" : "→"}
                </span>
              </a>
            </li>
          ))}
        </ul>
      </section>
      <div className="flex flex-wrap items-center gap-3">
        <ShareLink label="Copy a link to this page" />
      </div>
      {showQr ? (
        <figure
          className="hidden items-center gap-4 rounded-card border border-border p-3 lg:flex"
          data-testid="contact-panel-qr"
        >
          <Image
            unoptimized
            src={`${CONTACT_PATH}/qr.svg`}
            alt="QR code that opens this contact page on a phone"
            width={96}
            height={96}
            className="size-24 rounded-sm"
          />
          <figcaption className="text-sm text-muted">
            On your phone? Scan this to open the same contact page there.
          </figcaption>
        </figure>
      ) : null}
    </div>
  );
}
