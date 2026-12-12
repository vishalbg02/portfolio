import Link from "next/link";
import { cn } from "@/lib/utils/cn";
import { Decode } from "./Decode";
import { PixelText } from "./PixelText";
import { Reveal } from "./Reveal";

export function SectionHeader({
  prefix,
  label,
  id,
  title,
  ask,
  chapter,
  className,
}: {
  prefix: string;
  label: string;
  id?: string;
  title?: string;
  ask?: string;
  chapter?: number;
  className?: string;
}) {
  return (
    <header className={cn("relative mb-8 md:mb-12", !!chapter && "pt-6 md:pt-10", className)}>
      {chapter ? (
        <span
          aria-hidden="true"
          data-depth=""
          style={{ ["--depth" as string]: "0.35" }}
          className="pointer-events-none absolute -top-6 right-0 -z-10 font-display text-[9rem] leading-none font-bold tracking-[-0.06em] text-transparent select-none text-outline md:-top-14 md:text-[16rem]"
        >
          {String(chapter).padStart(2, "0")}
        </span>
      ) : null}
      <div className="flex items-center gap-3 font-mono text-xs tracking-[0.12em] uppercase">
        {chapter ? (
          <Reveal threshold={0.6} className="shrink-0">
            <PixelText
              text={String(chapter).padStart(2, "0")}
              cell={4}
              gap={1}
              base={false}
              outline
              className="chapter-num"
            />
          </Reveal>
        ) : (
          <span aria-hidden="true" className="text-accent">
            {prefix}
          </span>
        )}
        <span id={id} className="text-muted">
          <Decode text={label} />
        </span>
        <span aria-hidden="true" className="h-px flex-1 bg-border" />
        {ask ? (
          <Link
            href="/#ask"
            prefetch={false}
            data-grid-open=""
            data-grid-question={ask}
            data-cursor="ask"
            aria-label={`Ask about this: ${label}`}
            className="needs-grid inline-flex items-center gap-1.5 rounded-sm text-[11px] tracking-normal text-muted normal-case transition-colors hover:text-accent pointer-coarse:min-h-11"
          >
            <span aria-hidden="true" className="text-accent">
              ?
            </span>
            Ask about this
          </Link>
        ) : null}
      </div>
      {title ? (
        chapter ? (
          <div data-reveal="rise" className="mt-5 max-w-[22ch]">
            <h2 data-weight="" className="display-lg text-balance text-text">
              <Decode text={title} />
            </h2>
          </div>
        ) : (
          <h2 className="mt-4 text-2xl font-semibold text-text md:text-3xl">
            <Decode text={title} />
          </h2>
        )
      ) : null}
    </header>
  );
}
