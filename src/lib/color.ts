import type { Color, Preset } from "./types";

/** The ready-made colors in light mode. They match --c-* in globals.css (a test checks this). */
export const PRESETS: Record<Preset, string> = { blue: "#2875d2", ink: "#141414", green: "#00702f", orange: "#f5821f", pink: "#b03fb8" };
const SURFACE = { light: "#ffffff", dark: "#1c1c1a" };

/** h is 0 to 360, s and v are 0 to 1. */
export type Hsv = { h: number; s: number; v: number };
type Hex = `#${string}`;

const isPreset = (color: Color): color is Preset => color in PRESETS;
export const toHex = (color: Color): Hex => (isPreset(color) ? PRESETS[color] : color) as Hex;

const rgb = (hex: string) => [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16));
const hexOf = (parts: number[]): Hex => `#${parts.map((n) => Math.round(n).toString(16).padStart(2, "0")).join("")}`;

export function hsvToHex({ h, s, v }: Hsv): Hex {
  const part = (n: number) => {
    const k = (n + h / 60) % 6;
    return 255 * v * (1 - s * Math.max(0, Math.min(k, 4 - k, 1)));
  };
  return hexOf([part(5), part(3), part(1)]);
}

export function hexToHsv(hex: string): Hsv {
  const [r, g, b] = rgb(hex).map((n) => n / 255);
  const v = Math.max(r, g, b);
  const d = v - Math.min(r, g, b);
  const h = !d ? 0 : v === r ? ((g - b) / d + 6) % 6 : v === g ? (b - r) / d + 2 : (r - g) / d + 4;
  return { h: h * 60, s: v ? d / v : 0, v };
}

const linear = (hex: string) => rgb(hex).map((n) => (n / 255 <= 0.04045 ? n / 255 / 12.92 : ((n / 255 + 0.055) / 1.055) ** 2.4));
const luminance = (hex: string) => linear(hex).reduce((sum, n, i) => sum + n * [0.2126, 0.7152, 0.0722][i], 0);
export function contrast(a: string, b: string): number {
  const [low, high] = [luminance(a), luminance(b)].sort((x, y) => x - y);
  return (high + 0.05) / (low + 0.05);
}

/**
 * The chosen color, moved toward black (light mode) or white (dark mode) only as
 * far as needed to be seen: 3 to 1 against the card, the WCAG minimum for charts.
 */
export function visible(hex: Hex, theme: "light" | "dark"): Hex {
  const end = theme === "light" ? 0 : 255;
  for (let step = 0; step < 50; step++) {
    const next = hexOf(rgb(hex).map((n) => n + (end - n) * (step / 50)));
    if (contrast(next, SURFACE[theme]) >= 3) return next;
  }
  return hexOf([end, end, end]);
}

const textOn = (hex: string) => (contrast(hex, "#ffffff") >= contrast(hex, "#000000") ? "#ffffff" : "#000000");
// --day is 100% in light mode and 0% in dark mode, so CSS picks the side by itself.
const byTheme = (light: string, dark: string) => `color-mix(in srgb, ${light} var(--day), ${dark})`;

/** CSS for a line, dot or bar in this color. */
export const cssColor = (color: Color) =>
  isPreset(color) ? `var(--c-${color})` : byTheme(visible(color, "light"), visible(color, "dark"));
/** CSS for text on top of it. */
export const cssOnColor = (color: Color) =>
  isPreset(color) ? `var(--on-${color})` : byTheme(textOn(visible(color, "light")), textOn(visible(color, "dark")));

/** How different two colors look (OKLab distance). Under about 0.08 is hard to tell apart on a chart. */
export function difference(a: Color, b: Color): number {
  const lab = (color: Color) => {
    const [r, g, bl] = linear(visible(toHex(color), "light"));
    const l = Math.cbrt(0.4122214708 * r + 0.5363325363 * g + 0.0514459929 * bl);
    const m = Math.cbrt(0.2119034982 * r + 0.6806995451 * g + 0.1073969566 * bl);
    const s = Math.cbrt(0.0883024619 * r + 0.2817188376 * g + 0.6299787005 * bl);
    return [
      0.2104542553 * l + 0.793617785 * m - 0.0040720468 * s,
      1.9779984951 * l - 2.428592205 * m + 0.4505937099 * s,
      0.0259040371 * l + 0.7827717662 * m - 0.808675766 * s,
    ];
  };
  const [x, y] = [lab(a), lab(b)];
  return Math.hypot(...x.map((n, i) => n - y[i]));
}

/** A starting color for a new group: an unused ready-made one, or else the one that stands out most. */
export function nextColor(used: Color[]): Color {
  const free = (Object.keys(PRESETS) as Preset[]).find((p) => !used.includes(p));
  if (free) return free;
  const gap = (c: Color) => Math.min(...used.map((u) => difference(c, u)));
  const wheel = Array.from({ length: 24 }, (_, i) => hsvToHex({ h: i * 15, s: 0.8, v: 0.85 }));
  return wheel.reduce((best, c) => (gap(c) > gap(best) ? c : best));
}
