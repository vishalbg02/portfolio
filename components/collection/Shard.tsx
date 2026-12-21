export function Shard({
  id,
  className,
}: {
  id: "experience" | "stack" | "activity" | "now";
  className?: string;
}) {
  return (
    <button
      type="button"
      data-shard={id}
      aria-label="Hidden shard: collect it"
      className={`shard ${className ?? ""}`}
    >
      <span aria-hidden="true" className="shard-mark" />
    </button>
  );
}
