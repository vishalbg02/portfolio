import { cn } from "@/lib/utils/cn";

/**
 * "Try it live" for a site that cannot be framed: a button that opens the real site in a sized window, a Phone ·
 * Desktop toggle for that window's size, and a hint saying what will happen. Server-rendered markup; the click is
 * handled by its container through `onTryLiveClick` (lib/work/try-live.ts), so it costs no component of its own.
 * On a touch screen there is no window to size: the toggle hides and the button opens a new tab.
 */
export function TryLive({
  project,
  url,
  name,
  hintId,
  ownHint = true,
  className,
}: {
  project: string;
  url: string;
  name: string;
  /** The id of the hint ("Opens the real site in a window.") the button is described by. */
  hintId: string;
  /** False when the caller renders the hint itself (with `TryLiveHint`), elsewhere in its layout. */
  ownHint?: boolean;
  className?: string;
}) {
  const seg =
    "h-7 px-2.5 font-mono text-xs text-muted transition-colors hover:text-text aria-pressed:bg-surface-2 aria-pressed:text-text";
  return (
    <div
      data-try-live-group={project}
      className={cn("flex flex-wrap items-center gap-x-3 gap-y-1.5", className)}
    >
      <button
        type="button"
        data-cursor-label="Try"
        data-try-live={url}
        aria-describedby={hintId}
        className="inline-flex h-9 items-center gap-2 rounded-sm border border-accent px-3.5 font-mono text-sm text-accent transition-colors hover:bg-accent hover:text-bg pointer-coarse:h-11"
      >
        Try it live <span aria-hidden="true">⧉</span>
        <span className="sr-only"> ({name})</span>
      </button>
      <span
        role="group"
        aria-label="Window size"
        className="inline-flex overflow-hidden rounded-sm border border-border pointer-coarse:hidden"
      >
        <button type="button" data-try-size="phone" aria-pressed="true" className={seg}>
          Phone
        </button>
        <button
          type="button"
          data-try-size="desktop"
          aria-pressed="false"
          className={cn(seg, "border-l border-border")}
        >
          Desktop
        </button>
      </span>
      {ownHint ? <TryLiveHint id={hintId} className="w-full font-mono text-[11px] text-muted" /> : null}
    </div>
  );
}

/** What "Try it live" will do, worded for the pointer: a window on a mouse or pen, a new tab on a touch screen. */
export function TryLiveHint({ id, className }: { id: string; className?: string }) {
  return (
    <span id={id} className={className}>
      <span className="pointer-coarse:hidden">Opens the real site in a window.</span>
      <span className="hidden pointer-coarse:inline">Opens the real site in a new tab.</span>
    </span>
  );
}
