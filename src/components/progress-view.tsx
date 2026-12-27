"use client";

import Link from "next/link";
import { useMemo, useState } from "react";
import { addDays, shortDate, shortDateYear } from "@/lib/dates";
import { activeDays, buckets, cumulative, firstDay, formatNumber, pickRange, pointsByGroup, rangeDays, rawByDay, sinceStart, sumOver, togglePick, usefulRanges, withUnit, type RangeId } from "@/lib/stats";
import { BarChart } from "./bar-chart";
import { ChartTable } from "./chart-table";
import { LineChart } from "./line-chart";
import { useStore } from "./store";
import { Dot, Segmented } from "./ui";

export const MODES = [{ id: "running", label: "All-time total" }, { id: "period", label: "This period only" }] as const;
export type Mode = (typeof MODES)[number]["id"];

/**
 * Period and counting choices, shared by the combined and single-habit pages.
 * A choice that would not change the chart is not offered at all.
 */
export function useFilters(today: string, first: string | null) {
  const [chosen, setChosen] = useState<RangeId | null>(null);
  const [mode, setMode] = useState<Mode>("running");
  const useful = usefulRanges(today, first);
  const range = pickRange(chosen, useful);
  const bar =
    useful.length > 1 ? (
      <div className="filters">
        <Segmented label="Period" options={useful} value={range} onChange={setChosen} />
        {range !== "all" && <Segmented label="Start the line from" options={MODES} value={mode} onChange={setMode} />}
      </div>
    ) : (
      <p className="muted later">Choices like 5 days and 30 days appear here once you have logged for longer.</p>
    );
  return { range, fromZero: mode === "period" && range !== "all", bar };
}

export const lineLabels = (days: string[]) => {
  const format = days.length > 300 ? shortDateYear : shortDate;
  return [`Before ${format(days[0])}`, ...days.map(format)];
};

export function ProgressView() {
  const { entries, habits, groups, today, base } = useStore();
  // Groups the user tapped. Empty means show them all.
  const [picked, setPicked] = useState<string[]>([]);

  const first = useMemo(() => firstDay(entries), [entries]);
  const { range, fromZero, bar } = useFilters(today, first);
  const days = useMemo(() => rangeDays(range, today, first), [range, today, first]);
  const byGroup = useMemo(() => pointsByGroup(entries, habits, groups), [entries, habits, groups]);

  const used = groups.filter((g) => habits.some((h) => h.group_id === g.id));
  const lines = used.map((g) => ({ id: g.id, name: g.name, color: g.color, values: cumulative(byGroup.get(g.id)!, days, fromZero) }));
  const isShown = (id: string) => picked.length === 0 || picked.includes(id);
  const shown = lines.filter((l) => isShown(l.id));
  const labels = lineLabels(days);
  const groupsOf = buckets(days);
  const bars = used.filter((g) => isShown(g.id)).map((g) => ({ id: g.id, name: g.name, color: g.color, values: groupsOf.map((b) => sumOver(byGroup.get(g.id)!, b.days)) }));
  const unit = groupsOf[0].label.startsWith("Week") ? "week" : days.length > 190 ? "month" : "day";

  const total = (list: string[]) => used.reduce((sum, g) => sum + sumOver(byGroup.get(g.id)!, list), 0);
  const now = total(days);
  const counted = sinceStart(days, first).length;
  // Only compare with an earlier period that was logged from its first day.
  const before = days.map((d) => addDays(d, -days.length));
  const comparable = range !== "all" && first !== null && first <= before[0];

  // Flat lines at zero say nothing, so point to the one thing that helps.
  if (!entries.length)
    return (
      <div className="state">
        <h1>Your chart starts with one tap</h1>
        <p>Log something today and your first line appears here.</p>
        <Link href={base} className="btn green">Log today</Link>
      </div>
    );

  return (
    <div>
      <header className="head">
        <h1>Progress</h1>
        <p>
          {activeDays(entries, days)} of {counted} {counted === 1 ? "day" : "days"} active{counted < days.length && " since you started"}, {formatNumber(now)} points.
          {comparable && ` The ${days.length} days before that: ${formatNumber(total(before))}.`}
        </p>
      </header>
      {bar}

      <section className="card">
        <h2>Everything, added up</h2>
        <p className="muted">A full daily goal is 1 point, so 4 of 5 prayers adds 0.8. Tap a name to see only that one, then tap more to compare.</p>
        <div className="legend">
          {lines.map((l) => (
            <button key={l.id} aria-pressed={picked.includes(l.id)} className={isShown(l.id) ? "" : "off"} onClick={() => setPicked((p) => togglePick(p, l.id, used.map((g) => g.id)))}>
              <Dot color={l.color} />{l.name}<b>{formatNumber(l.values[l.values.length - 1])}</b>
            </button>
          ))}
          {picked.length > 0 && <button className="all" onClick={() => setPicked([])}>Show all</button>}
        </div>
            <LineChart label="Points added up over time" series={shown} labels={labels} height={340} />
            <ChartTable first="Up to" columns={shown.map((s) => s.name)} rows={labels.map((label, i) => ({ label, values: shown.map((s) => s.values[i]) }))} />
      </section>

      {bars.length > 0 && (
        <section className="card">
          <h2>Points per {unit}</h2>
          <BarChart label={`Points per ${unit}`} series={bars} labels={groupsOf.map((b) => b.label)} />
          <ChartTable first={unit[0].toUpperCase() + unit.slice(1)} columns={bars.map((s) => s.name)} rows={groupsOf.map((b, i) => ({ label: b.label, values: bars.map((s) => s.values[i]) }))} />
        </section>
      )}

      <h2 className="sub">Each habit on its own</h2>
      <p className="muted">Real counts here: 4 prayers is 4. Open one for its full chart.</p>
      <div className="tiles">
        {used.flatMap((g) => habits.filter((h) => h.group_id === g.id && !h.archived).map((h) => {
          const raw = rawByDay(entries, h.id);
          const line = cumulative(raw, days, fromZero);
          return (
            <Link key={h.id} href={`${base}/habit/${h.id}`} className="card tile">
              <span><Dot color={g.color} />{h.name}</span>
              <b>{withUnit(sumOver(raw, days), h.unit)}</b>
              <small>{formatNumber(line[0])} to {formatNumber(line[line.length - 1])}</small>
              <Spark values={line} color={g.color} />
            </Link>
          );
        }))}
      </div>
    </div>
  );
}

function Spark({ values, color }: { values: number[]; color: string }) {
  const [low, high] = [values[0], values[values.length - 1]];
  const y = (v: number) => (high > low ? 36 - ((v - low) / (high - low)) * 32 : 36);
  return (
    <svg viewBox="0 0 100 40" preserveAspectRatio="none" aria-hidden>
      <polyline points={values.map((v, i) => `${(i / (values.length - 1)) * 100},${y(v)}`).join(" ")} fill="none" stroke={`var(--c-${color})`} strokeWidth={2} vectorEffect="non-scaling-stroke" strokeLinejoin="round" />
    </svg>
  );
}
