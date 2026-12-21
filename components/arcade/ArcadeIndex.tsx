"use client";

import { useEffect } from "react";
import { openArcade } from "@/lib/arcade/events";
import { isGameId } from "@/lib/arcade/games";
import { ArcadeHub } from "./ArcadeHub";

export function ArcadeIndex() {
  useEffect(() => {
    const wanted = new URLSearchParams(window.location.search).get("play");
    if (!isGameId(wanted)) return;
    const afterListenersAttach = window.setTimeout(() => {
      window.history.replaceState(window.history.state, "", window.location.pathname);
      openArcade(wanted);
    }, 0);
    return () => window.clearTimeout(afterListenersAttach);
  }, []);

  return <ArcadeHub onPick={(id) => openArcade(id)} />;
}
