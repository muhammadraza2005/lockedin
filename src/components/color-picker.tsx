"use client";

import { useState } from "react";
import { cssColor, hexToHsv, hsvToHex, PRESETS, toHex, visible, type Hsv } from "@/lib/color";
import type { Color, Preset } from "@/lib/types";

const clamp = (n: number, min: number, max: number) => Math.min(Math.max(n, min), max);

/** A color wheel: around it changes the color, toward the middle makes it paler. */
export function ColorPicker({ value, onChange }: { value: Color; onChange: (color: Color) => void }) {
  // Kept here as well, because a hex code forgets the hue once a color is gray or black.
  const [hsv, setHsv] = useState(() => hexToHsv(toHex(value)));
  const pick = (next: Hsv) => {
    setHsv(next);
    onChange(hsvToHex(next));
  };
  // From black, any spot on the wheel would still be black, so brighten it first.
  const lit = (v: number) => (v < 0.3 ? 0.85 : v);

  const follow = (e: React.PointerEvent<HTMLDivElement>) => {
    const box = e.currentTarget.getBoundingClientRect();
    const x = (e.clientX - box.left) / (box.width / 2) - 1;
    const y = (e.clientY - box.top) / (box.height / 2) - 1;
    pick({ h: ((Math.atan2(x, -y) * 180) / Math.PI + 360) % 360, s: Math.min(Math.hypot(x, y), 1), v: lit(hsv.v) });
  };
  const keys = (e: React.KeyboardEvent) => {
    const move = { ArrowLeft: [-5, 0], ArrowRight: [5, 0], ArrowUp: [0, 0.05], ArrowDown: [0, -0.05] }[e.key];
    if (!move) return;
    e.preventDefault();
    pick({ h: (hsv.h + move[0] + 360) % 360, s: clamp(hsv.s + move[1], 0, 1), v: lit(hsv.v) });
  };

  const hex = toHex(value);
  const angle = (hsv.h * Math.PI) / 180;
  const moved = !(value in PRESETS) && (visible(hex, "light") !== hex || visible(hex, "dark") !== hex);
  return (
    <div className="picker">
      <div className="wheel" role="slider" tabIndex={0} aria-label="Color wheel. Left and right change the color, up and down make it stronger or paler."
        aria-valuemin={0} aria-valuemax={360} aria-valuenow={Math.round(hsv.h)} aria-valuetext={hex}
        onPointerDown={(e) => { e.currentTarget.setPointerCapture(e.pointerId); follow(e); }}
        onPointerMove={(e) => e.currentTarget.hasPointerCapture(e.pointerId) && follow(e)}
        onKeyDown={keys}>
        <i style={{ left: `${50 + Math.sin(angle) * hsv.s * 50}%`, top: `${50 - Math.cos(angle) * hsv.s * 50}%`, background: hex }} />
      </div>
      <label className="bright">Brightness
        <input type="range" min={10} max={100} value={Math.round(hsv.v * 100)} style={{ "--full": hsvToHex({ ...hsv, v: 1 }) } as React.CSSProperties}
          onChange={(e) => pick({ ...hsv, v: Number(e.target.value) / 100 })} />
      </label>
      <div className="colors" role="group" aria-label="Ready-made colors">
        {(Object.keys(PRESETS) as Preset[]).map((c) => (
          <button key={c} type="button" aria-label={c === "ink" ? "black" : c} aria-pressed={c === value} style={{ background: cssColor(c) }}
            onClick={() => { setHsv(hexToHsv(PRESETS[c])); onChange(c); }} />
        ))}
      </div>
      <div className="preview">
        <span>Your line</span>
        <svg viewBox="0 0 200 36" preserveAspectRatio="none" aria-hidden>
          <polyline points="2,33 40,26 80,22 120,12 160,9 198,3" fill="none" stroke={cssColor(value)} strokeWidth={3} strokeLinecap="round" strokeLinejoin="round" vectorEffect="non-scaling-stroke" />
        </svg>
      </div>
      {moved && <p className="muted">Shown a little darker in light mode or lighter in dark mode, so the line is always easy to see.</p>}
    </div>
  );
}
