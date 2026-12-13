"use client";

import Link from "next/link";
import { useSyncExternalStore } from "react";
import { greetingFor } from "@/lib/hero/greeting";
import { readSession, type Place } from "@/lib/visits";

type Hello = { greeting: string; back: boolean; place: Place | null; festive: boolean };

let cached: Hello | null = null;
const read = (): Hello => {
  if (cached) return cached;
  const s = readSession();
  cached = {
    greeting: greetingFor(new Date().getHours()),
    back: Boolean(s?.returning),
    place: s?.place && s.place.path !== window.location.pathname ? s.place : null,
    festive: document.documentElement.dataset.season === "december",
  };
  return cached;
};
const noop = () => () => {};

export function GridHello() {
  const hello = useSyncExternalStore(noop, read, () => null);
  if (!hello) return null;
  return (
    <p className="text-sm text-text" data-testid="grid-hello">
      {hello.greeting === "Up late?" ? hello.greeting : `${hello.greeting}.`}
      {hello.back ? " Welcome back." : ""}
      {hello.festive ? " Happy holidays." : ""}
      {hello.place ? (
        <>
          {" "}
          <Link href={hello.place.path} className="text-link underline-offset-4 hover:underline">
            Continue where you left off: {hello.place.title}
          </Link>
        </>
      ) : null}
    </p>
  );
}
