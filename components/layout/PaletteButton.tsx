"use client";

import { Kbd } from "@/components/palette/Kbd";
import { useIsMac } from "@/components/palette/useIsMac";
import { openOmnibar } from "@/lib/grid/events";
import { preloadOmnibar } from "@/lib/shortcuts";

/** Nav pill advertising ⌘K: opens the Omnibar (commands and GRID). Desktop only; hidden below md. */
export function PaletteButton() {
  const isMac = useIsMac();
  return (
    <button
      type="button"
      onClick={() => openOmnibar()}
      onPointerEnter={preloadOmnibar}
      onFocus={preloadOmnibar}
      aria-keyshortcuts="Control+K Meta+K"
      className="hidden h-8 items-center gap-2 rounded-pill border border-border pr-3 pl-3 font-mono text-xs text-muted transition-colors hover:border-border-2 hover:text-text md:inline-flex xl:pr-1.5 pointer-coarse:h-11"
    >
      Search
      <span className="hidden gap-1 xl:flex">
        <Kbd>{isMac ? "⌘" : "Ctrl"}</Kbd>
        <Kbd>K</Kbd>
      </span>
    </button>
  );
}
