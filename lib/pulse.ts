export type Pulse = {
  contributions: Array<{ date: string; count: number }>;
  source: "live" | "snapshot";
  posts: Array<{ slug: string; title: string; date: string }>;
  releases: Array<{ version: string; date: string; title: string }>;
};

export type Since = {
  contributions: number;
  posts: Pulse["posts"];
  releases: Pulse["releases"];
};

const dateOf = (ms: number) => new Date(ms).toISOString().slice(0, 10);

export function sinceLast(pulse: Pulse, lastMs: number): Since {
  const day = dateOf(lastMs);
  return {
    contributions: pulse.contributions.filter((d) => d.date > day).reduce((n, d) => n + d.count, 0),
    posts: pulse.posts.filter((p) => p.date > day),
    releases: pulse.releases.filter((r) => r.date > day),
  };
}

const plural = (n: number, one: string, many = `${one}s`) => `${n} ${n === 1 ? one : many}`;

export function sinceLine(s: Since): string | null {
  const parts = [
    ...(s.contributions ? [plural(s.contributions, "GitHub contribution")] : []),
    ...(s.posts.length ? [plural(s.posts.length, "new Ship Log post")] : []),
    ...(s.releases.length
      ? [`${plural(s.releases.length, "site update")} (v${s.releases[0]!.version})`]
      : []),
  ];
  if (!parts.length) return null;
  return parts.length === 1 ? parts[0]! : `${parts.slice(0, -1).join(", ")} and ${parts.at(-1)}`;
}
