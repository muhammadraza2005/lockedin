"use client";

import { useState } from "react";
import { cssColor } from "@/lib/color";
import { formatNumber, ticks } from "@/lib/stats";
import type { Color } from "@/lib/types";
import { useWidth } from "./use-width";

export type Series = { id: string; name: string; color: Color; values: number[] };

type Props = {
  /** What the chart shows, for screen readers. */
  label: string;
  series: Series[];
  /** One label per value. The first is the starting point, before the period. */
  labels: string[];
  height?: number;
};

const TOP = 14;
const BOTTOM = 28;

/** Cumulative lines: days along the bottom, running count up the side. */
export function LineChart({ label, series, labels, height = 300 }: Props) {
  const [ref, width] = useWidth<HTMLDivElement>();
  const [active, setActive] = useState<number | null>(null);

  const all = series.flatMap((s) => s.values);
  const yTicks = ticks(Math.min(...all, Infinity) === Infinity ? 0 : Math.min(...all), Math.max(...all, 0));
  const [low, high] = [yTicks[0], yTicks[yTicks.length - 1]];
  const left = 12 + Math.max(...yTicks.map((t) => formatNumber(t).length)) * 7.5;
  const right = 46;
  const last = labels.length - 1;
  const x = (i: number) => left + (i / Math.max(last, 1)) * (width - left - right);
  const y = (v: number) => TOP + (1 - (v - low) / (high - low)) * (height - TOP - BOTTOM);

  // Values at the line ends are printed only while they have room.
  const ends = series.map((s) => ({ id: s.id, value: s.values[last], y: y(s.values[last]) })).sort((a, b) => a.y - b.y);
  const roomy = ends.every((e, i) => i === 0 || e.y - ends[i - 1].y >= 14);

  const labelCount = Math.max(2, Math.min(labels.length, Math.floor((width - left - right) / 96)));
  const xLabels = [...new Set(Array.from({ length: labelCount }, (_, i) => Math.round((i / (labelCount - 1)) * last)))];

  const point = (clientX: number, box: DOMRect) => {
    const ratio = (clientX - box.left - left) / (width - left - right);
    setActive(Math.max(0, Math.min(last, Math.round(ratio * last))));
  };
  const shown = active === null ? null : Math.min(active, last);

  return (
    <div className="chart" ref={ref}>
      <svg
        width={width}
        height={height}
        role="img"
        aria-label={`${label}. ${series.map((s) => `${s.name}: from ${formatNumber(s.values[0])} to ${formatNumber(s.values[last])}`).join(". ")}`}
        tabIndex={0}
        onPointerMove={(e) => point(e.clientX, e.currentTarget.getBoundingClientRect())}
        onPointerDown={(e) => point(e.clientX, e.currentTarget.getBoundingClientRect())}
        onPointerLeave={(e) => e.pointerType === "mouse" && setActive(null)}
        // Only when reached with the keyboard. A tap also focuses, and must keep its own day.
        onFocus={(e) => e.currentTarget.matches(":focus-visible") && setActive((i) => i ?? last)}
        onBlur={() => setActive(null)}
        onKeyDown={(e) => {
          const step = { ArrowLeft: -1, ArrowRight: 1 }[e.key];
          if (!step) return;
          e.preventDefault();
          setActive((i) => Math.max(0, Math.min(last, (i ?? last) + step)));
        }}
      >
        {yTicks.map((t) => (
          <g key={t}>
            <line x1={left} x2={width - right} y1={y(t)} y2={y(t)} className="grid" />
            <text x={left - 8} y={y(t) + 4} textAnchor="end">{formatNumber(t)}</text>
          </g>
        ))}
        {xLabels.map((i) => (
          <text key={i} x={x(i)} y={height - 6} textAnchor={i === 0 ? "start" : i === last ? "end" : "middle"}>{i === 0 ? "Start" : labels[i]}</text>
        ))}
        {series.length === 1 && (
          <path
            d={`M${x(0)},${y(low)} ${series[0].values.map((v, i) => `L${x(i)},${y(v)}`).join(" ")} L${x(last)},${y(low)} Z`}
            fill={cssColor(series[0].color)}
            opacity={0.1}
          />
        )}
        {shown !== null && <line x1={x(shown)} x2={x(shown)} y1={TOP} y2={height - BOTTOM} className="cross" />}
        {series.map((s) => (
          <g key={s.id}>
            <polyline points={s.values.map((v, i) => `${x(i)},${y(v)}`).join(" ")} fill="none" stroke={cssColor(s.color)} strokeWidth={2.5} strokeLinejoin="round" strokeLinecap="round" />
            <circle cx={x(shown ?? last)} cy={y(s.values[shown ?? last])} r={5} fill={cssColor(s.color)} className="dot" />
          </g>
        ))}
        {roomy && ends.map((e) => (
          <text key={e.id} x={x(last) + 10} y={e.y + 4} className="end">{formatNumber(e.value)}</text>
        ))}
      </svg>
      {shown !== null && (
        <Tooltip x={x(shown)} width={width} title={labels[shown]}
          rows={[...series].sort((a, b) => b.values[shown] - a.values[shown]).map((s) => ({ id: s.id, name: s.name, color: s.color, value: formatNumber(s.values[shown]) }))} />
      )}
    </div>
  );
}

type Row = { id: string; name: string; color: Color; value: string };

export function Tooltip({ x, width, title, rows }: { x: number; width: number; title: string; rows: Row[] }) {
  // Sits on whichever side of the pointer has more room.
  const side = x > width / 2 ? { right: width - x + 12 } : { left: x + 12 };
  return (
    <div className="tip" style={side} aria-live="polite">
      <p>{title}</p>
      {rows.map((r) => (
        <div key={r.id}>
          <i style={{ background: cssColor(r.color) }} />
          <strong>{r.value}</strong>
          <span>{r.name}</span>
        </div>
      ))}
    </div>
  );
}
