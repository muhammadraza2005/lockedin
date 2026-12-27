"use client";

import Link from "next/link";
import { useState } from "react";
import { lastDays } from "@/lib/dates";
import { activeDays, formatNumber, rawByDay, sumOver, withUnit } from "@/lib/stats";
import { useStore } from "./store";
import { Dot, Segmented } from "./ui";

const WINDOWS = [{ id: "5", label: "5 days" }, { id: "20", label: "20 days" }, { id: "30", label: "30 days" }] as const;

/** "Look what the last 20 days added up to", so one missed day stays in proportion. */
export function Recap() {
  const { entries, habits, groups, today, base } = useStore();
  const [size, setSize] = useState<"5" | "20" | "30">("20");
  const days = lastDays(today, Number(size));
  const active = activeDays(entries, days);
  const filled = new Set(entries.map((e) => e.day));
  const rows = habits
    .map((habit) => ({ habit, total: sumOver(rawByDay(entries, habit.id), days) }))
    .filter((r) => r.total > 0)
    .sort((a, b) => Math.min(b.total / b.habit.goal, 99) - Math.min(a.total / a.habit.goal, 99));

  return (
    <section className="card recap" aria-labelledby="recap">
      <h2 id="recap">What you have done</h2>
      <Segmented label="Period" options={WINDOWS} value={size} onChange={setSize} />
      <p className="big"><b>{formatNumber(active)}</b> of the last {size} days active</p>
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
