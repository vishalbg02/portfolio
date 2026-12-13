import Link from "next/link";
import { citationLabels, parseBlocks, type Inline } from "@/lib/ai/sanitize";
import type { Source } from "@/lib/ai/protocol";

/**
 * Renders a model answer as plain React text (never as HTML). Citations [n] become links to the
 * source page; numbers with no matching source are dropped by the parser.
 */
export function AnswerText({
  text,
  sources,
  streaming = false,
  labels,
  hot = null,
  onHot,
  onCite,
}: {
  text: string;
  sources: Source[];
  /** Shows a caret after the last word while the answer is still arriving. */
  streaming?: boolean;
  labels?: Map<number, number>;
  hot?: number | null;
  onHot?: (n: number | null) => void;
  onCite?: (src: Source) => void;
}) {
  const blocks = parseBlocks(text, sources.length);
  const numbers = labels ?? citationLabels(text, sources.length);
  const caret = streaming ? <span aria-hidden="true" className="grid-caret" /> : null;
  const renderInline = (parts: Inline[]) =>
    parts.map((p, i) => {
      if (p.kind === "text") return <span key={i}>{p.text}</span>;
      if (p.kind === "bold")
        return (
          <strong key={i} className="font-semibold text-text">
            {p.text}
          </strong>
        );
      const src = sources[p.n - 1];
      const label = numbers.get(p.n) ?? p.n;
      return src ? (
        <sup key={i} className="mx-px">
          <Link
            href={src.url}
            data-cite={label}
            data-cursor-label="Jump to source"
            aria-label={`Source ${label}: ${src.title}`}
            onClick={(e) => {
              if (!onCite) return;
              e.preventDefault();
              onCite(src);
            }}
            onPointerEnter={() => onHot?.(p.n)}
            onPointerLeave={() => onHot?.(null)}
            onFocus={() => onHot?.(p.n)}
            onBlur={() => onHot?.(null)}
            className={`rounded-[2px] font-mono text-[11px] text-link underline-offset-2 hover:underline ${hot === p.n ? "bg-surface-2 underline" : ""}`}
          >
            [{label}]
          </Link>
        </sup>
      ) : null;
    });

  return (
    <div className="space-y-2 text-[15px] leading-relaxed text-text">
      {blocks.map((b, i) =>
        b.kind === "p" ? (
          <p key={i}>
            {renderInline(b.inline)}
            {i === blocks.length - 1 ? caret : null}
          </p>
        ) : (
          <ul key={i} className="space-y-1.5">
            {b.items.map((item, j) => (
              <li key={j} className="flex gap-2.5">
                <span aria-hidden="true" className="text-accent">
                  ›
                </span>
                <span>
                  {renderInline(item)}
                  {i === blocks.length - 1 && j === b.items.length - 1 ? caret : null}
                </span>
              </li>
            ))}
          </ul>
        ),
      )}
    </div>
  );
}
