import { MODE_KIT, type GridMode, type KitItem } from "@/lib/ai/modes";

export function ModeKit({
  mode,
  onPick,
  disabled = false,
}: {
  mode: GridMode;
  onPick: (item: KitItem) => void;
  disabled?: boolean;
}) {
  const kit = MODE_KIT[mode];
  if (!kit) return null;
  return (
    <section data-mode-kit={mode} aria-label={kit.title} className="demo-in">
      <h3 className="font-mono text-[11px] tracking-[0.1em] text-muted uppercase">{kit.title}</h3>
      <ul className="mt-2 grid gap-2 sm:grid-cols-2">
        {kit.items.map((item) => (
          <li key={item.label}>
            <button
              type="button"
              disabled={disabled}
              onClick={() => onPick(item)}
              className="flex min-h-11 w-full flex-col items-start rounded-card border border-border bg-bg px-3.5 py-2.5 text-left transition-colors hover:border-accent disabled:opacity-50"
            >
              <span className="text-sm font-medium text-text">{item.label}</span>
              <span className="mt-0.5 text-xs text-muted">{item.detail}</span>
            </button>
          </li>
        ))}
      </ul>
    </section>
  );
}
