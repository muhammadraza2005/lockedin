"use client";

import { useState } from "react";
import { cssColor } from "@/lib/color";
import { formatNumber, tidy, ticks } from "@/lib/stats";
import type { Color } from "@/lib/types";
import { Tooltip } from "./line-chart";
import { useWidth } from "./use-width";

export type BarSeries = { id: string; name: string; color: Color; values: number[] };

const TOP = 14;
const BOTTOM = 28;
const GAP = 2;

/** A bar with rounded top corners and a flat base. */
function bar(x: number, y: number, w: number, h: number, round: boolean) {
  const r = round ? Math.min(4, w / 2, h) : 0;
  return `M${x},${y + h} V${y + r} Q${x},${y} ${x + r},${y} H${x + w - r} Q${x + w},${y} ${x + w},${y + r} V${y + h} Z`;
}

/** How much was done in each day, week or month. Several series stack up. */
export function BarChart({ label, series, labels, goal, height = 220 }: {
  label: string;
  series: BarSeries[];
  labels: string[];
  goal?: { value: number; label: string };
  height?: number;
}) {
  const [ref, width] = useWidth<HTMLDivElement>();
  const [active, setActive] = useState<number | null>(null);

  const totals = labels.map((_, i) => tidy(series.reduce((sum, s) => sum + s.values[i], 0)));
  const yTicks = ticks(0, Math.max(...totals, goal?.value ?? 0, 1), 3);
  const high = yTicks[yTicks.length - 1];
  const left = 12 + Math.max(...yTicks.map((t) => formatNumber(t).length)) * 7.5;
  const plot = width - left - 8;
  const slot = plot / labels.length;
  const thick = Math.min(24, Math.max(2, slot - (slot > 12 ? 6 : GAP)));
  const y = (v: number) => TOP + (1 - v / high) * (height - TOP - BOTTOM);

  const every = Math.max(1, Math.ceil(labels.length / Math.max(2, Math.floor(plot / 88))));
  const best = totals.indexOf(Math.max(...totals));
  const shown = active === null ? null : Math.min(active, labels.length - 1);

  return (
    <div className="chart" ref={ref}>
      <svg
        width={width}
        height={height}
        role="img"
        aria-label={`${label}. Highest: ${formatNumber(totals[best])}, ${labels[best]}.`}
        tabIndex={0}
        onPointerLeave={(e) => e.pointerType === "mouse" && setActive(null)}
        onFocus={(e) => e.currentTarget.matches(":focus-visible") && setActive((i) => i ?? labels.length - 1)}
        onBlur={() => setActive(null)}
        onKeyDown={(e) => {
          const step = { ArrowLeft: -1, ArrowRight: 1 }[e.key];
          if (!step) return;
          e.preventDefault();
          setActive((i) => Math.max(0, Math.min(labels.length - 1, (i ?? labels.length - 1) + step)));
        }}
      >
        {yTicks.map((t) => (
          <g key={t}>
            <line x1={left} x2={width - 8} y1={y(t)} y2={y(t)} className="grid" />
            <text x={left - 8} y={y(t) + 4} textAnchor="end">{formatNumber(t)}</text>
          </g>
        ))}
        {labels.map((name, i) => {
          const cx = left + slot * (i + 0.5);
          const parts = series.filter((s) => s.values[i] > 0);
          let below = 0;
          return (
            <g key={i} opacity={shown === null || shown === i ? 1 : 0.45}>
              {parts.map((s, n) => {
                const from = below;
                below += s.values[i];
                const h = y(from) - y(below) - (n > 0 ? GAP : 0);
                return h > 0 && <path key={s.id} d={bar(cx - thick / 2, y(below), thick, h, n === parts.length - 1)} fill={cssColor(s.color)} />;
              })}
              {i % every === 0 && <text x={Math.min(Math.max(cx, left + 18), width - 34)} y={height - 6} textAnchor="middle">{name.replace("Week of ", "")}</text>}
              <rect x={left + slot * i} y={0} width={slot} height={height - BOTTOM} fill="transparent" onPointerEnter={() => setActive(i)} onPointerDown={() => setActive(i)} />
            </g>
          );
        })}
        {goal && (
          <g pointerEvents="none">
            <line x1={left} x2={width - 8} y1={y(goal.value)} y2={y(goal.value)} className="goal" />
            <text x={width - 8} y={y(goal.value) - 5} textAnchor="end" className="end">{goal.label}</text>
          </g>
        )}
      </svg>
      {shown !== null && (
        <Tooltip x={left + slot * (shown + 0.5)} width={width}
          title={series.length > 1 ? `${labels[shown]}: ${formatNumber(totals[shown])} in total` : labels[shown]}
          rows={series.filter((s) => series.length === 1 || s.values[shown] > 0).map((s) => ({ id: s.id, name: s.name, color: s.color, value: formatNumber(s.values[shown]) }))} />
      )}
    </div>
  );
}
