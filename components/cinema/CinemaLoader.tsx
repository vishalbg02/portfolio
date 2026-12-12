"use client";

import dynamic from "next/dynamic";
import { useEffect, useState } from "react";

const CinemaHost = dynamic(() => import("./CinemaHost"), { ssr: false });

export function CinemaLoader() {
  const [on, setOn] = useState(false);
  useEffect(() => {
    const go = () => setOn(true);
    const idle = "requestIdleCallback" in window;
    const id = idle ? window.requestIdleCallback(go, { timeout: 900 }) : 0;
    const t = idle ? 0 : window.setTimeout(go, 700);
    const opts = { once: true, passive: true, capture: true } as const;
    window.addEventListener("pointermove", go, opts);
    window.addEventListener("scroll", go, opts);
    window.addEventListener("keydown", go, opts);
    return () => {
      if (id) window.cancelIdleCallback(id);
      window.clearTimeout(t);
      window.removeEventListener("pointermove", go, opts);
      window.removeEventListener("scroll", go, opts);
      window.removeEventListener("keydown", go, opts);
    };
  }, []);
  return on ? <CinemaHost /> : null;
}
