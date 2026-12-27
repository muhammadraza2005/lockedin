"use client";

import Link from "next/link";
import { useState } from "react";
import { daysBetween, lastDays } from "@/lib/dates";
import { activeDays, firstDay, formatNumber, rawByDay, sinceStart, sumOver, withUnit } from "@/lib/stats";
import { useStore } from "./store";
import { Dot, Segmented } from "./ui";

const WINDOWS = [{ id: "7", label: "7 days" }, { id: "20", label: "20 days" }, { id: "30", label: "30 days" }] as const;

/** "Look what the last 20 days added up to", so one missed day stays in proportion. */
export function Recap() {
  const { entries, habits, groups, today, base } = useStore();
  const [chosen, setSize] = useState<"7" | "20" | "30">("20");
  // Offer sizes up to the first one that covers all history. Bigger ones would look the same.
  const first = firstDay(entries);
  const history = first ? daysBetween(first, today) + 1 : 0;
  const sizes = WINDOWS.filter((_, i) => i === 0 || Number(WINDOWS[i - 1].id) < history);
  const size = sizes.some((s) => s.id === chosen) ? chosen : sizes[sizes.length - 1].id;
  const days = lastDays(today, Number(size));
  const active = activeDays(entries, days);
  const counted = sinceStart(days, first).length;
  const filled = new Set(entries.map((e) => e.day));
  const rows = habits
    .map((habit) => ({ habit, total: sumOver(rawByDay(entries, habit.id), days) }))
    .filter((r) => r.total > 0)
    .sort((a, b) => Math.min(b.total / b.habit.goal, 99) - Math.min(a.total / a.habit.goal, 99));

  return (
    <section className="card recap" aria-labelledby="recap">
      <h2 id="recap">What you have done</h2>
      {sizes.length > 1 && <Segmented label="Period" options={sizes} value={size} onChange={setSize} />}
      <p className="big"><b>{formatNumber(active)}</b> {counted < days.length ? `of ${counted} ${counted === 1 ? "day" : "days"} active since you started` : `of the last ${size} days active`}</p>
      <div className="days" aria-hidden>
        {days.map((d) => <i key={d} className={filled.has(d) ? "on" : ""} />)}
      </div>
      {rows.length ? (
        <ul>
          {rows.map(({ habit, total }) => (
            <li key={habit.id}>
              <Link href={`${base}/habit/${habit.id}`}>
                <Dot color={groups.find((g) => g.id === habit.group_id)?.color ?? "ink"} />
                <span>{habit.name}</span>
                <b>{withUnit(total, habit.unit)}</b>
              </Link>
            </li>
          ))}
        </ul>
      ) : (
        <p className="muted">Log your first habit and it shows up here.</p>
      )}
    </section>
  );
}
