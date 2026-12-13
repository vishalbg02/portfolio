"use client";

import dynamic from "next/dynamic";
import { useEffect, useState } from "react";
import { OPEN_AMBIENT_EVENT } from "@/lib/ambient";

const Ambient = dynamic(() => import("./Ambient"), { ssr: false });

export function AmbientHost() {
  const [open, setOpen] = useState(false);
  useEffect(() => {
    const onOpen = () => setOpen(true);
    window.addEventListener(OPEN_AMBIENT_EVENT, onOpen);
    return () => window.removeEventListener(OPEN_AMBIENT_EVENT, onOpen);
  }, []);
  return open ? <Ambient onClose={() => setOpen(false)} /> : null;
}
