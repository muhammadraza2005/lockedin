"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { ArrowLeft } from "lucide-react";
import { useState } from "react";
import { cssColor } from "@/lib/color";
import { dayNumber, lastDays, longDate, weekStart, daysBetween, weekdayShort } from "@/lib/dates";
import { buckets, cumulative, firstDay, formatNumber, RANGES, rangeDays, rawByDay, sinceStart, sumOver, withUnit, type RangeId } from "@/lib/stats";
import { BarChart } from "./bar-chart";
import { ChartTable } from "./chart-table";
import { LineChart } from "./line-chart";
import { lineLabels } from "./progress-view";
import { useStore } from "./store";
import { Dot, Segmented } from "./ui";

export function HabitView({ id }: { id: string }) {
  const { entries, habits, groups, today, base, setDay } = useStore();
  const router = useRouter();
  const habit = habits.find((h) => h.id === id);
  const own = entries.filter((e) => e.habit_id === id);
  const first = firstDay(own);
  const [range, setRange] = useState<RangeId>("7");

  if (!habit)
    return (
      <div className="state">
        <h1>This habit does not exist</h1>
        <Link href={`${base}/progress`} className="btn">Back to progress</Link>
      </div>
    );

  const raw = rawByDay(own, id);
  const color = groups.find((g) => g.id === habit.group_id)?.color ?? "ink";
  const days = rangeDays(range, today, first);
  const line = cumulative(raw, days);
  const labels = lineLabels(days);
  // Yes-or-no habits read better as "times per week" than as a row of ones.
  const bars = buckets(days, habit.kind === "check" ? "week" : "day");
  const size = bars[0].label.startsWith("Week") ? "week" : days.length > 190 ? "month" : "day";
  const barValues = bars.map((b) => sumOver(raw, b.days));
  const wanted = new Set(days);
  const counted = Math.max(sinceStart(days, first).length, 1);
  const parts = habit.items.map((item) => ({ item, count: own.filter((e) => wanted.has(e.day) && e.items.includes(item)).length }));
  const grid = lastDays(today, 28 + daysBetween(weekStart(today), today) + 1);

  return (
    <div>
      <Link href={`${base}/progress`} className="back"><ArrowLeft size={18} aria-hidden />Progress</Link>
      <header className="head">
        <h1><Dot color={color} />{habit.name}</h1>
        <p>{withUnit(sumOver(raw, days), habit.unit)} in {range === "all" ? "total" : `the last ${days.length} days`}, on {days.filter((d) => raw.has(d)).length} different days.</p>
      </header>
      <div className="filters"><Segmented label="Period" options={RANGES} value={range} onChange={setRange} /></div>

      <section className="card">
        <h2>{formatNumber(line[0])} to {formatNumber(line[line.length - 1])}</h2>
        <p className="muted">{habit.unit[0].toUpperCase() + habit.unit.slice(1)}, added up day by day.</p>
        <LineChart label={`${habit.name}, added up`} series={[{ id, name: habit.unit, color, values: line }]} labels={labels} />
        <ChartTable first="Up to" columns={["Total"]} rows={labels.map((label, i) => ({ label, values: [line[i]] }))} />
      </section>

      <div className="pair">
        <section className="card">
          <h2>Per {size}</h2>
          <BarChart label={`${habit.name} per ${size}`} series={[{ id, name: habit.unit, color, values: barValues }]} labels={bars.map((b) => b.label)}
            goal={size === "day" ? { value: habit.goal, label: `Goal ${formatNumber(habit.goal)}` } : undefined} />
          <ChartTable first={size[0].toUpperCase() + size.slice(1)} columns={[habit.unit]} rows={bars.map((b, i) => ({ label: b.label, values: [barValues[i]] }))} />
        </section>

        <section className="card">
          <h2>Last 5 weeks</h2>
          <p className="muted">Tap a day to change it.</p>
          <div className="month">
            {grid.slice(0, 7).map((d) => <span key={d}>{weekdayShort(d)}</span>)}
            {grid.map((d) => {
              const value = raw.get(d) ?? 0;
              return (
                <button key={d} aria-label={`${longDate(d)}: ${withUnit(value, habit.unit)}`}
                  style={{ "--fill": `color-mix(in srgb, ${cssColor(color)} ${value ? 18 + Math.min(value / habit.goal, 1) * 34 : 0}%, var(--tile))` } as React.CSSProperties}
                  onClick={() => { setDay(d); router.push(base); }}>
                  <small>{dayNumber(d)}</small>
                  <b>{value ? formatNumber(value) : ""}</b>
                </button>
              );
            })}
          </div>
        </section>
      </div>

      {parts.length > 0 && (
        <section className="card">
          <h2>Which ones you do most</h2>
          <p className="muted">Out of {counted} {counted === 1 ? "day" : "days"}.</p>
          <ul className="parts">
            {parts.map(({ item, count }) => (
              <li key={item}>
                <span>{item}</span>
                <i><em style={{ width: `${(count / counted) * 100}%`, background: cssColor(color) }} /></i>
                <b>{count}</b>
              </li>
            ))}
          </ul>
        </section>
      )}
    </div>
  );
}
