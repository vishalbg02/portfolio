export type Hsl = { h: number; s: number; l: number };

export function parseHex(raw: string): string | null {
  const v = raw.trim().replace(/^#/, "").toLowerCase();
  if (/^[0-9a-f]{3}$/.test(v)) return `#${[...v].map((c) => c + c).join("")}`;
  return /^[0-9a-f]{6}$/.test(v) ? `#${v}` : null;
}

export function hexToHsl(hex: string): Hsl {
  const n = parseInt(hex.slice(1), 16);
  const r = ((n >> 16) & 255) / 255;
  const g = ((n >> 8) & 255) / 255;
  const b = (n & 255) / 255;
  const max = Math.max(r, g, b);
  const min = Math.min(r, g, b);
  const l = (max + min) / 2;
  if (max === min) return { h: 0, s: 0, l: l * 100 };
  const d = max - min;
  const s = l > 0.5 ? d / (2 - max - min) : d / (max + min);
  const h = max === r ? (g - b) / d + (g < b ? 6 : 0) : max === g ? (b - r) / d + 2 : (r - g) / d + 4;
  return { h: h * 60, s: s * 100, l: l * 100 };
}

export function hslToHex({ h, s, l }: Hsl): string {
  const sat = s / 100;
  const light = l / 100;
  const k = (n: number) => (n + h / 30) % 12;
  const a = sat * Math.min(light, 1 - light);
  const f = (n: number) => light - a * Math.max(-1, Math.min(k(n) - 3, Math.min(9 - k(n), 1)));
  return `#${[f(0), f(8), f(4)]
    .map((x) =>
      Math.round(x * 255)
        .toString(16)
        .padStart(2, "0"),
    )
    .join("")}`;
}

const channel = (c: number) => (c <= 0.03928 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4);
export function luminance(hex: string): number {
  const n = parseInt(hex.slice(1), 16);
  return (
    0.2126 * channel(((n >> 16) & 255) / 255) +
    0.7152 * channel(((n >> 8) & 255) / 255) +
    0.0722 * channel((n & 255) / 255)
  );
}

export function contrast(a: string, b: string): number {
  const [hi, lo] = [luminance(a), luminance(b)].sort((x, y) => y - x) as [number, number];
  return Math.round(((hi + 0.05) / (lo + 0.05)) * 100) / 100;
}

export const STEPS = [50, 100, 200, 300, 400, 500, 600, 700, 800, 900] as const;
const LIGHTNESS = [96, 90, 80, 68, 56, 45, 36, 28, 20, 13];

export function scale(base: string, calm = true): Array<{ step: number; hex: string }> {
  const { h, s } = hexToHsl(base);
  const sat = calm ? Math.min(s, 55) : s;
  return STEPS.map((step, i) => {
    const l = LIGHTNESS[i]!;
    const edge = Math.abs(l - 50) / 50;
    return { step, hex: hslToHex({ h, s: sat * (1 - edge * 0.45), l }) };
  });
}

export const neutralFor = (base: string) =>
  scale(hslToHex({ ...hexToHsl(base), s: Math.min(hexToHsl(base).s, 8) }), true);

export function cssVars(name: string, steps: Array<{ step: number; hex: string }>): string {
  const safe = name.replace(/[^a-z0-9-]/gi, "").toLowerCase() || "brand";
  return steps.map((s) => `  --${safe}-${s.step}: ${s.hex};`).join("\n");
}
