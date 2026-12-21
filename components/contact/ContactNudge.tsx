import { TalkTrigger } from "./TalkTrigger";
import { ShareLink } from "./ShareLink";
import { contact } from "@/content/contact";
import type { OpenContact } from "@/lib/contact/panel";
import { cn } from "@/lib/utils/cn";

export function ContactNudge({
  line,
  detail,
  share = false,
  className,
}: {
  line: string;
  detail?: OpenContact;
  share?: boolean;
  className?: string;
}) {
  return (
    <aside
      aria-label="Get in touch"
      data-testid="contact-nudge"
      className={cn(
        "flex flex-wrap items-center gap-x-4 gap-y-3 rounded-card border border-border bg-surface p-5",
        className,
      )}
    >
      <p className="min-w-0 flex-1 basis-64 text-text">{line}</p>
      <div className="flex flex-wrap items-center gap-3">
        <TalkTrigger
          detail={detail}
          className="inline-flex min-h-11 items-center gap-1.5 rounded-sm border border-accent bg-accent px-4 font-medium text-bg"
        >
          Let&apos;s talk
        </TalkTrigger>
        <a
          href={`mailto:${contact.email}`}
          className="inline-flex min-h-11 items-center text-sm text-link underline-offset-4 hover:underline"
        >
          {contact.email}
        </a>
        {share ? <ShareLink label="Copy link" /> : null}
      </div>
    </aside>
  );
}
