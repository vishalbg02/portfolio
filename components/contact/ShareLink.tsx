"use client";

import { useState } from "react";
import { track } from "@/lib/analytics";
import { copyText } from "@/lib/clipboard";
import { site } from "@/lib/site";
import { toast } from "@/lib/toast";
import { cn } from "@/lib/utils/cn";

export const cleanLink = (path: string) => `${site.url}${path === "/" ? "" : path.replace(/\/+$/, "")}`;

export function ShareLink({
  path,
  label = "Copy link",
  className,
}: {
  path?: string;
  label?: string;
  className?: string;
}) {
  const [copied, setCopied] = useState(false);
  const share = async () => {
    const url = cleanLink(path ?? window.location.pathname);
    track("share_link", { path: new URL(url).pathname });
    if (await copyText(url)) {
      setCopied(true);
      toast.success("Link copied");
      window.setTimeout(() => setCopied(false), 1600);
    } else toast.error("Couldn't copy in this browser");
  };
  return (
    <button
      type="button"
      onClick={share}
      data-testid="share-link"
      className={cn(
        "inline-flex min-h-11 items-center gap-1.5 rounded-sm border border-border px-3 text-sm text-text transition-colors hover:border-border-2",
        className,
      )}
    >
      <span aria-hidden="true">{copied ? "✓" : "⧉"}</span>
      {copied ? "Copied" : label}
    </button>
  );
}
