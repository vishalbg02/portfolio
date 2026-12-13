"use client";

import { useMemo, useState } from "react";
import { copyText } from "@/lib/clipboard";
import { contrast, cssVars, neutralFor, parseHex, scale } from "@/lib/labs/palette";
import { toast } from "@/lib/toast";

const field =
  "w-full rounded-sm border border-border bg-bg px-3 py-2 font-mono text-sm text-text outline-none focus-visible:border-accent";

const grade = (r: number) => (r >= 7 ? "AAA" : r >= 4.5 ? "AA" : r >= 3 ? "AA large" : "fails");

export default function PaletteLab() {
  const [raw, setRaw] = useState("#45ad5c");
  const [calm, setCalm] = useState(true);
  const [name, setName] = useState("brand");
  const base = parseHex(raw);
  const steps = useMemo(() => (base ? scale(base, calm) : []), [base, calm]);
  const neutral = useMemo(() => (base ? neutralFor(base) : []), [base]);
  const css = base ? `:root {\n${cssVars(name, steps)}\n${cssVars(`${name}-neutral`, neutral)}\n}` : "";

  return (
    <div className="grid gap-5">
      <div className="grid gap-3 sm:grid-cols-[auto_1fr_1fr] sm:items-end">
        <label className="grid gap-1.5 text-sm">
          <span className="text-muted">Pick</span>
          <input
            type="color"
            value={base ?? "#45ad5c"}
            onChange={(e) => setRaw(e.target.value)}
            className="h-10 w-16 cursor-pointer rounded-sm border border-border bg-bg"
          />
        </label>
        <label className="grid gap-1.5 text-sm">
          <span className="text-muted">Base colour (hex)</span>
          <input value={raw} onChange={(e) => setRaw(e.target.value)} spellCheck={false} className={field} />
        </label>
        <label className="grid gap-1.5 text-sm">
          <span className="text-muted">Variable name</span>
          <input
            value={name}
            onChange={(e) => setName(e.target.value)}
            spellCheck={false}
            className={field}
          />
        </label>
      </div>
      <label className="flex items-center gap-2 text-sm">
        <input
          type="checkbox"
          checked={calm}
          onChange={(e) => setCalm(e.target.checked)}
          className="size-4 accent-[var(--accent)]"
        />
        Keep it calm (caps saturation so nothing turns neon)
      </label>
      {!base ? (
        <p className="text-sm text-danger">Enter a hex colour like #45ad5c or #4a5.</p>
      ) : (
        <>
          {[
            { label: "Scale", list: steps },
            { label: "Matching neutral", list: neutral },
          ].map(({ label, list }) => (
            <section key={label}>
              <h3 className="font-mono text-[11px] tracking-[0.12em] text-muted uppercase">{label}</h3>
              <ul className="mt-2 grid grid-cols-5 gap-2 sm:grid-cols-10">
                {list.map((s) => {
                  const onLight = contrast(s.hex, "#ffffff");
                  const onDark = contrast(s.hex, "#0d1117");
                  return (
                    <li key={s.step} className="grid gap-1">
                      <span
                        className="h-14 rounded-sm border border-border"
                        style={{ background: s.hex }}
                        aria-hidden="true"
                      />
                      <span className="font-mono text-[11px] text-text">{s.step}</span>
                      <span className="font-mono text-[10px] text-muted">{s.hex}</span>
                      <span
                        className="font-mono text-[10px] text-muted"
                        title="Contrast as text on white / on near-black"
                      >
                        {onLight}:1 {grade(onLight)}
                        <br />
                        {onDark}:1 {grade(onDark)}
                      </span>
                    </li>
                  );
                })}
              </ul>
            </section>
          ))}
          <section>
            <div className="flex items-center justify-between">
              <h3 className="font-mono text-[11px] tracking-[0.12em] text-muted uppercase">CSS</h3>
              <button
                type="button"
                onClick={async () => {
                  if (await copyText(css)) toast.success("Copied the CSS variables.");
                  else toast.error("Couldn't copy in this browser.");
                }}
                className="inline-flex min-h-8 items-center rounded-sm border border-border px-2.5 font-mono text-[11px] text-muted hover:text-text pointer-coarse:min-h-11"
              >
                Copy
              </button>
            </div>
            <pre className="mt-2 overflow-x-auto rounded-card border border-border bg-surface p-4 font-mono text-xs text-text">
              {css}
            </pre>
          </section>
        </>
      )}
      <p className="text-xs text-muted">
        Ratios are WCAG 2 contrast for each swatch used as text on white and on near-black. AA needs 4.5:1 for
        body text and 3:1 for large text and UI.
      </p>
    </div>
  );
}
