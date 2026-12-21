const MONTHS = ["jan", "feb", "mar", "apr", "may", "jun", "jul", "aug", "sep", "oct", "nov", "dec"];

export function periodEnd(period: string | null): number {
  if (!period) return 0;
  const found = [...period.toLowerCase().matchAll(/\b([a-z]{3})[a-z]*\.?\s+(\d{4})\b/g)].flatMap((m) => {
    const month = MONTHS.indexOf(m[1]!);
    return month < 0 ? [] : [Number(m[2]) * 12 + month];
  });
  return found.length > 0 ? Math.max(...found) : 0;
}
