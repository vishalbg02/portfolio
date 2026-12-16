"use client";

import { Dialog } from "radix-ui";
import Link from "next/link";
import { ContactHub } from "./ContactHub";
import { CONTACT_PATH, type OpenContact } from "@/lib/contact/panel";

export default function ContactPanel({
  open,
  request,
  onOpenChange,
  returnFocus,
}: {
  open: boolean;
  request: OpenContact;
  onOpenChange: (open: boolean) => void;
  returnFocus?: () => HTMLElement | null;
}) {
  return (
    <Dialog.Root open={open} onOpenChange={onOpenChange}>
      <Dialog.Portal>
        <Dialog.Overlay className="fixed inset-0 z-[70] bg-bg/80" />
        <Dialog.Content
          data-testid="contact-panel"
          aria-describedby="contact-panel-note"
          onCloseAutoFocus={(e) => {
            const target = returnFocus?.();
            if (!target?.isConnected) return;
            e.preventDefault();
            target.focus();
          }}
          className="fixed inset-x-0 bottom-0 z-[71] max-h-[92dvh] overflow-y-auto rounded-t-card border border-border bg-surface p-5 focus:outline-none sm:inset-x-auto sm:top-0 sm:right-0 sm:bottom-0 sm:max-h-none sm:w-[460px] sm:rounded-none sm:border-y-0 sm:border-r-0"
        >
          <div className="flex items-start justify-between gap-3">
            <div>
              <Dialog.Title className="text-xl font-semibold text-text">Let&apos;s talk</Dialog.Title>
              <p id="contact-panel-note" className="mt-1 text-sm text-muted">
                Send a message, book a call, or pick whatever is easiest for you.
              </p>
            </div>
            <Dialog.Close
              aria-label="Close"
              className="inline-flex size-11 shrink-0 items-center justify-center rounded-sm border border-border text-muted hover:border-border-2 hover:text-text"
            >
              <span aria-hidden="true">✕</span>
            </Dialog.Close>
          </div>
          <div className="mt-5">
            <ContactHub
              key={`${request.tab ?? ""}${request.topic ?? ""}${request.message ?? ""}`}
              idPrefix="panel"
              tab={request.tab}
              topic={request.topic}
              message={request.message}
              showQr
            />
          </div>
          <p className="mt-5 font-mono text-[11px] text-muted">
            This panel also lives at{" "}
            <Link
              href={CONTACT_PATH}
              className="text-link underline-offset-4 hover:underline"
              onClick={() => onOpenChange(false)}
            >
              {CONTACT_PATH}
            </Link>
            . What you send is used only to reply.{" "}
            <Link
              href="/privacy#contact"
              className="text-link underline-offset-4 hover:underline"
              onClick={() => onOpenChange(false)}
            >
              Privacy
            </Link>
          </p>
        </Dialog.Content>
      </Dialog.Portal>
    </Dialog.Root>
  );
}
