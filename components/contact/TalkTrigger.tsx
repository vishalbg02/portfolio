"use client";

import Link from "next/link";
import type { ComponentProps, MouseEvent } from "react";
import { CONTACT_PATH, openContact, type OpenContact } from "@/lib/contact/panel";

type Props = Omit<ComponentProps<typeof Link>, "href"> & { detail?: OpenContact };

export function TalkTrigger({ detail, onClick, children, ...rest }: Props) {
  const handle = (e: MouseEvent<HTMLAnchorElement>) => {
    onClick?.(e);
    if (e.defaultPrevented || e.button !== 0 || e.metaKey || e.ctrlKey || e.shiftKey || e.altKey) return;
    if (window.location.pathname === CONTACT_PATH) return;
    e.preventDefault();
    openContact(detail);
  };
  return (
    <Link href={CONTACT_PATH} prefetch={false} data-talk="" onClick={handle} {...rest}>
      {children}
    </Link>
  );
}
