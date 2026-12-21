"use client";

import dynamic from "next/dynamic";
import { usePathname } from "next/navigation";
import { useEffect, useState } from "react";
import { unlock } from "@/lib/achievements";
import { cameBackAnotherDay, readSession, rememberPlace, startSession, type Session } from "@/lib/visits";
import { nowMs } from "@/lib/utils/now";

const WelcomeBack = dynamic(() => import("./WelcomeBack"), { ssr: false });

const AWAY_MS = 30 * 60_000;

type Start = { session: Session; welcome: boolean; anotherDay: boolean };

let started: Start | null = null;

function begin(): Start {
  started ??= open();
  return started;
}

function open(): Start {
  const already = readSession();
  const now = nowMs();
  const { session, state } = startSession(now);
  const away = session.previous !== null && now - session.previous > AWAY_MS;
  return { session, welcome: !already && session.returning && away, anotherDay: cameBackAnotherDay(state) };
}

function markNew(previous: number | null) {
  if (!previous) return;
  const day = new Date(previous).toISOString().slice(0, 10);
  for (const el of document.querySelectorAll<HTMLElement>("[data-since]")) {
    if ((el.dataset.since ?? "") > day) el.dataset.new = "true";
  }
}

export function VisitHost() {
  const path = usePathname();
  const [start] = useState(begin);
  const [welcome, setWelcome] = useState(start.welcome);

  useEffect(() => {
    if (start.anotherDay) unlock("return");
  }, [start.anotherDay]);

  useEffect(() => {
    const t = window.setTimeout(() => {
      markNew(start.session.previous);
      rememberPlace({ path, title: document.title.split(" | ")[0]!.split(" · ")[0]!.trim() });
    }, 400);
    return () => window.clearTimeout(t);
  }, [path, start.session.previous]);

  const { previous, place } = start.session;
  return welcome && previous ? (
    <WelcomeBack
      previous={previous}
      place={place && place.path !== path ? place : null}
      onClose={() => setWelcome(false)}
    />
  ) : null;
}
