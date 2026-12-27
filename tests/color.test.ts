import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { contrast, cssColor, difference, hexToHsv, hsvToHex, nextColor, PRESETS, visible } from "@/lib/color";
import type { Color } from "@/lib/types";

const wheel = [0, 0.5, 1].flatMap((s) => [0.1, 0.5, 1].flatMap((v) => Array.from({ length: 36 }, (_, i) => hsvToHex({ h: i * 10, s, v }))));

describe("colors from the wheel", () => {
  it("turns wheel positions into the right color and back", () => {
    expect([0, 60, 120, 240].map((h) => hsvToHex({ h, s: 1, v: 1 }))).toEqual(["#ff0000", "#ffff00", "#00ff00", "#0000ff"]);
    for (const hex of wheel) expect(hsvToHex(hexToHsv(hex))).toBe(hex);
  });
  it("keeps every color visible in both themes", () => {
    for (const hex of wheel) {
      expect(contrast(visible(hex, "light"), "#ffffff")).toBeGreaterThanOrEqual(3);
      expect(contrast(visible(hex, "dark"), "#1c1c1a")).toBeGreaterThanOrEqual(3);
    }
  });
  it("leaves a color alone when it is already easy to see", () => expect(visible("#d03050", "light")).toBe("#d03050"));
  it("uses the theme's own shade for ready-made colors", () => expect(cssColor("blue")).toBe("var(--c-blue)"));
  it("matches the ready-made colors in the stylesheet", () => {
    const css = readFileSync("src/app/globals.css", "utf8");
    for (const [name, hex] of Object.entries(PRESETS)) expect(css).toContain(`--c-${name}: ${hex};`);
  });
  it("starts each new group on a color that stands apart", () => {
    const used: Color[] = [];
    for (let i = 0; i < 9; i++) {
      const next = nextColor(used);
      for (const u of used) expect(difference(next, u)).toBeGreaterThan(0.08);
      used.push(next);
    }
  });
});
