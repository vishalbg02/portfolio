"use client";

import dynamic from "next/dynamic";
import { useEffect, useRef, useState } from "react";
import { track } from "@/lib/analytics";
import { OPEN_CONTACT_EVENT, type OpenContact } from "@/lib/contact/panel";

const ContactPanel = dynamic(() => import("./ContactPanel"), { ssr: false });

export function ContactHost() {
  const [request, setRequest] = useState<OpenContact | null>(null);
  const [open, setOpen] = useState(false);
  const opener = useRef<HTMLElement | null>(null);

  useEffect(() => {
    const onOpen = (e: Event) => {
      const detail = (e as CustomEvent<OpenContact | undefined>).detail ?? {};
      opener.current = document.activeElement instanceof HTMLElement ? document.activeElement : null;
      setRequest(detail);
      setOpen(true);
      track("contact_open", { tab: detail.tab ?? "message" });
    };
    window.addEventListener(OPEN_CONTACT_EVENT, onOpen);
    return () => window.removeEventListener(OPEN_CONTACT_EVENT, onOpen);
  }, []);

  return request ? (
    <ContactPanel open={open} request={request} onOpenChange={setOpen} returnFocus={() => opener.current} />
  ) : null;
}
