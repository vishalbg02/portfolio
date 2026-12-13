"use client";

import { openAmbient } from "@/lib/ambient";
import { inkUnlocked } from "@/lib/delight";
import { useId, useSyncExternalStore } from "react";
import { parsePrefs, prefsSnapshot, savePrefs, subscribePrefs, type Prefs } from "@/lib/prefs";
import { setSound } from "@/lib/sound";
import { useSoundOn } from "@/lib/use-sound";
import { readUnlocked, snapshot as achSnapshot, subscribe as achSubscribe } from "@/lib/achievements";
import { cursorStyle, setCursorStyle, subscribeCursor, type CursorStyle } from "@/lib/cursor/prefs";

const subscribeFine = (cb: () => void) => {
  const m = window.matchMedia("(pointer: fine) and (hover: hover)");
  m.addEventListener("change", cb);
  return () => m.removeEventListener("change", cb);
};
const fineSnapshot = () => window.matchMedia("(pointer: fine) and (hover: hover)").matches;

type Option<V extends string> = { value: V; label: string };

function Segmented<V extends string>({
  label,
  value,
  options,
  onChange,
}: {
  label: string;
  value: V;
  options: Option<V>[];
  onChange: (v: V) => void;
}) {
  const id = useId();
  return (
    <fieldset className="grid gap-2">
      <legend id={id} className="mb-2 eyebrow">
        {label}
      </legend>
      <div
        role="radiogroup"
        aria-labelledby={id}
        className="grid auto-cols-fr grid-flow-col gap-1 rounded-sm bg-surface-2 p-1"
      >
        {options.map((o) => (
          <button
            key={o.value}
            type="button"
            role="radio"
            aria-checked={o.value === value}
            onClick={() => onChange(o.value)}
            className="min-h-9 rounded-[6px] px-2 text-sm text-muted transition-colors hover:text-text aria-checked:bg-surface-3 aria-checked:text-text aria-checked:shadow-[inset_0_0_0_1px_var(--border-2)] pointer-coarse:min-h-11"
          >
            {o.label}
          </button>
        ))}
      </div>
    </fieldset>
  );
}

function Toggle({
  label,
  hint,
  on,
  onChange,
}: {
  label: string;
  hint: string;
  on: boolean;
  onChange: (v: boolean) => void;
}) {
  return (
    <button
      type="button"
      role="switch"
      aria-checked={on}
      onClick={() => onChange(!on)}
      className="flex min-h-11 w-full items-center justify-between gap-4 rounded-sm px-1 text-left"
    >
      <span>
        <span className="block text-sm text-text">{label}</span>
        <span className="block text-xs text-muted">{hint}</span>
      </span>
      <span
        aria-hidden="true"
        className="relative h-6 w-10 shrink-0 rounded-pill border border-border-2 bg-surface-2"
      >
        <span
          className="absolute top-0.5 left-0.5 size-[18px] rounded-pill bg-muted transition-transform duration-200 ease-[var(--ease-spring)]"
          style={{
            transform: on ? "translateX(16px)" : undefined,
            background: on ? "var(--accent)" : undefined,
          }}
        />
      </span>
    </button>
  );
}

export default function SettingsPanel() {
  const raw = useSyncExternalStore(subscribePrefs, prefsSnapshot, () => "");
  const prefs = parsePrefs(raw || null);
  const sound = useSoundOn();
  const pointer = useSyncExternalStore<CursorStyle>(subscribeCursor, cursorStyle, () => "standard");
  const fine = useSyncExternalStore(subscribeFine, fineSnapshot, () => false);
  const ach = useSyncExternalStore(achSubscribe, achSnapshot, () => "");
  const hidden = (ach !== "" && readUnlocked().length >= 4) || inkUnlocked();
  const set = (patch: Partial<Prefs>) => savePrefs({ ...prefs, ...patch });

  const themes: Option<Prefs["theme"]>[] = [
    { value: "dark", label: "Night" },
    { value: "day", label: "Paper" },
    ...(hidden || prefs.theme === "ink" ? [{ value: "ink" as const, label: "Ink" }] : []),
  ];

  return (
    <div className="grid gap-5">
      <Segmented label="Theme" value={prefs.theme} options={themes} onChange={(theme) => set({ theme })} />
      <Segmented
        label="Motion"
        value={prefs.motion}
        options={[
          { value: "system", label: "System" },
          { value: "reduce", label: "Calm" },
          { value: "full", label: "Full" },
        ]}
        onChange={(motion) => {
          set({ motion });
          window.setTimeout(() => location.reload(), 120);
        }}
      />
      {fine ? (
        <Segmented
          label="Pointer"
          value={pointer}
          options={[
            { value: "standard", label: "Standard" },
            { value: "minimal", label: "Minimal dot" },
            { value: "native", label: "Native" },
          ]}
          onChange={setCursorStyle}
        />
      ) : null}
      <div className="grid gap-1 border-t border-border pt-4">
        <Toggle
          label="Sound"
          hint="Soft clicks and a boot chime, off by default"
          on={sound}
          onChange={(v) => setSound(v)}
        />
        <Toggle
          label="Solid panels"
          hint="Less transparency and blur"
          on={prefs.transparency === "reduce"}
          onChange={(v) => set({ transparency: v ? "reduce" : "system" })}
        />
        <Toggle
          label="Higher contrast"
          hint="Brighter text and borders"
          on={prefs.contrast === "more"}
          onChange={(v) => set({ contrast: v ? "more" : "system" })}
        />
        <Toggle
          label="Time of day"
          hint="A slightly warmer or deeper background for dawn, dusk and night"
          on={prefs.tint === "on"}
          onChange={(v) => set({ tint: v ? "on" : "off" })}
        />
        <Toggle
          label="Seasonal touches"
          hint="Small notes for the time of year, like a holiday line in December"
          on={prefs.season === "on"}
          onChange={(v) => set({ season: v ? "on" : "off" })}
        />
        <button
          type="button"
          onClick={openAmbient}
          className="flex min-h-11 w-full items-center justify-between gap-4 rounded-sm px-1 text-left"
        >
          <span>
            <span className="block text-sm text-text">Ambient mode</span>
            <span className="block text-xs text-muted">
              A calm full-screen view to leave open. Esc leaves it
            </span>
          </span>
          <span aria-hidden="true" className="font-mono text-xs text-muted">
            Enter ↗
          </span>
        </button>
      </div>
    </div>
  );
}
