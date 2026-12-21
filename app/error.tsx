"use client";

import { Button, ButtonLink } from "@/components/ui/Button";
import { CONTACT_EMAIL } from "@/content/contact-email";
import Link from "next/link";

export default function Error({ error, reset }: { error: Error & { digest?: string }; reset: () => void }) {
  return (
    <section className="container-page py-24">
      <p className="font-mono text-sm text-danger">✕ runtime error</p>
      <h1 className="page-title mt-3">Something broke while rendering this page.</h1>
      <p className="mt-3 max-w-xl text-muted">
        It&apos;s been logged. You can retry, or head back home.
        {error.digest ? <span className="mt-2 block font-mono text-xs">ref: {error.digest}</span> : null}
      </p>
      <div className="mt-8 flex gap-3">
        <Button variant="solid" onClick={reset}>
          Try again
        </Button>
        <ButtonLink href="/" variant="ghost">
          Go home
        </ButtonLink>
      </div>
      <p className="mt-8 max-w-xl text-sm text-muted">
        If it keeps happening, I&apos;d like to know:{" "}
        <Link href="/contact" className="text-link underline-offset-4 hover:underline">
          send me a note
        </Link>{" "}
        or email{" "}
        <a href={`mailto:${CONTACT_EMAIL}`} className="text-link underline-offset-4 hover:underline">
          {CONTACT_EMAIL}
        </a>
        .
      </p>
    </section>
  );
}
