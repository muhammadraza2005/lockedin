"use client";

import Link from "next/link";
import { Check, ChevronDown, Minus, Plus } from "lucide-react";
import { useMemo, useState } from "react";
import { cssColor, cssOnColor } from "@/lib/color";
import { addDays, dayNumber, lastDays, longDate, shortDate, weekdayShort } from "@/lib/dates";
import { activeDays, firstDay, formatNumber, pointsByGroup, sinceStart, tidy, withUnit } from "@/lib/stats";
import type { Entry, Group, Habit } from "@/lib/types";
import { Recap } from "./recap";
import { useStore } from "./store";
import { Dot } from "./ui";

export function TodayView() {
  const { entries, habits, groups, today, day, setDay, base } = useStore();
  const onDay = new Map(entries.filter((e) => e.day === day).map((e) => [e.habit_id, e]));
  // An archived habit still shows on days it was logged, so old days stay complete.
  const visible = habits.filter((h) => !h.archived || onDay.has(h.id));
  const yesterday = addDays(today, -1);
  const first = firstDay(entries);
  // On your first day there is no yesterday to fill in yet.
  const missedYesterday = day === today && first !== null && first < yesterday && !entries.some((e) => e.day === yesterday);
  const recent = sinceStart(lastDays(today, 20), first);
  const byGroup = useMemo(() => pointsByGroup(entries, habits, groups), [entries, habits, groups]);
  const scoreOn = (d: string) => groups.reduce((sum, g) => sum + (byGroup.get(g.id)!.get(d) ?? 0), 0);
  const inUse = groups.filter((g) => visible.some((h) => h.group_id === g.id)).length;

  return (
    <div className="today">
      <header className="head">
        <h1>{day === today ? "Today" : day === yesterday ? "Yesterday" : longDate(day)}</h1>
        <p>
          {entries.length > 0
            ? recent.length === 20 ? `You were active ${activeDays(entries, recent)} of the last 20 days.` : `${activeDays(entries, recent)} active ${activeDays(entries, recent) === 1 ? "day" : "days"} since you started. Keep adding to it.`
            : "Tap what you have done today. Every tap adds to your total."}
        </p>
      </header>

      <div className="week">
        {lastDays(today, 7).map((d) => {
          const score = scoreOn(d);
          return (
            <button key={d} aria-pressed={d === day} aria-label={`${longDate(d)}, ${formatNumber(score)} points`} onClick={() => setDay(d)}>
              <span>{weekdayShort(d)}</span>
              <b>{dayNumber(d)}</b>
              <i><em style={{ width: `${Math.min(score / Math.max(inUse, 1), 1) * 100}%` }} /></i>
            </button>
          );
        })}
        <label className="older">
          Older day
          <input type="date" max={today} value={day} onChange={(e) => e.target.value && e.target.value <= today && setDay(e.target.value)} />
        </label>
      </div>

      {day !== today && (
        <div className="editing" role="status">
          <p>Filling in <b>{weekdayShort(day)} {shortDate(day)}</b></p>
          <button className="btn sm" onClick={() => setDay(today)}>Back to today</button>
        </div>
      )}

      {missedYesterday && (
        <div className="nudge">
          <p>Nothing is logged for yesterday, {shortDate(yesterday)}. Did you do something and forget?</p>
          <button className="btn sm" onClick={() => setDay(yesterday)}>Fill in yesterday</button>
        </div>
      )}

      <div className="split">
        <div className="groups">
          {groups.map((g) => {
            const list = visible.filter((h) => h.group_id === g.id);
            return list.length > 0 && <GroupCard key={g.id} group={g} habits={list} onDay={onDay} day={day} score={byGroup.get(g.id)!.get(day) ?? 0} />;
          })}
          {!visible.length && (
            <div className="card"><p>All your habits are archived. <Link href={`${base}/habits`} className="link">Add or restore one</Link>.</p></div>
          )}
          {visible.length > 0 && <p className="muted total">{formatNumber(scoreOn(day))} of {inUse} {inUse === 1 ? "point" : "points"} on this day. Each group is worth up to 1, shared equally between its habits.</p>}
        </div>
        <Recap />
      </div>
    </div>
  );
}

// Folded groups are remembered on this device, so the page stays as short as you left it.
const foldKey = (mode: string) => `lockedin-folded-${mode}`;
function readFolded(mode: string): string[] {
  try {
    const saved: unknown = JSON.parse(localStorage.getItem(foldKey(mode)) ?? "[]");
    return Array.isArray(saved) ? saved.filter((x) => typeof x === "string") : [];
  } catch {
    return [];
  }
}
function writeFolded(mode: string, ids: string[]) {
  try {
    localStorage.setItem(foldKey(mode), JSON.stringify(ids));
  } catch {}
}

function GroupCard({ group, habits, onDay, day, score }: { group: Group; habits: Habit[]; onDay: Map<string, Entry>; day: string; score: number }) {
  const { mode } = useStore();
  const [open, setOpen] = useState(() => !readFolded(mode).includes(group.id));
  const fold = () => {
    const rest = readFolded(mode).filter((id) => id !== group.id);
    writeFolded(mode, open ? [...rest, group.id] : rest);
    setOpen(!open);
  };
  return (
    <section className="card group" style={{ "--tone": cssColor(group.color), "--on-tone": cssOnColor(group.color) } as React.CSSProperties} aria-label={group.name}>
      <h2>
        <button aria-expanded={open} onClick={fold}>
          <Dot color={group.color} />
          {group.name}
          <span>{score >= 1 - 1e-9 ? "All done" : `${formatNumber(score)} / 1`}</span>
          <ChevronDown size={20} aria-hidden />
        </button>
      </h2>
      {open && habits.map((h) => {
        const entry = onDay.get(h.id);
        // The key resets a half-typed number when the day changes.
        if (h.kind === "check") return <CheckRow key={h.id} habit={h} entry={entry} day={day} />;
        if (h.kind === "checklist") return <ListRow key={h.id} habit={h} entry={entry} day={day} />;
        return <CountRow key={`${h.id} ${day}`} habit={h} entry={entry} day={day} />;
      })}
    </section>
  );
}

type RowProps = { habit: Habit; entry: Entry | undefined; day: string };

function CheckRow({ habit, entry, day }: RowProps) {
  const { log } = useStore();
  return (
    <button className="row check" aria-pressed={Boolean(entry)} onClick={() => log(habit, day, (now) => ({ value: now ? 0 : 1 }))}>
      <span>{habit.name}</span>
      <i className="tick">{entry && <Check size={18} strokeWidth={3} aria-hidden />}</i>
    </button>
  );
}

function ListRow({ habit, entry, day }: RowProps) {
  const { log } = useStore();
  const toggle = (item: string) =>
    log(habit, day, (now) => {
      // Built from the habit's own list, so items keep their order and renamed ones drop out.
      const items = habit.items.filter((i) => (i === item) !== Boolean(now?.items.includes(i)));
      return { value: items.length, items };
    });
  return (
    <div className="row list" role="group" aria-label={habit.name}>
      <p><span>{habit.name}</span><b>{formatNumber(entry?.value ?? 0)} / {habit.items.length}</b></p>
      <div className="chips">
        {habit.items.map((item) => (
          <button key={item} aria-pressed={Boolean(entry?.items.includes(item))} onClick={() => toggle(item)}>{item}</button>
        ))}
      </div>
    </div>
  );
}

const MAX = 99_999;

function CountRow({ habit, entry, day }: RowProps) {
  const { log } = useStore();
  // Text being typed right now. Null means the box shows the saved number.
  const [draft, setDraft] = useState<string | null>(null);
  const value = entry?.value ?? 0;
  const step = habit.goal >= 30 ? 10 : habit.goal >= 10 ? 5 : 1;
  const clean = (n: number) => (Number.isFinite(n) ? tidy(Math.min(Math.max(n, 0), MAX)) : 0);
  const move = (by: number) => {
    setDraft(null);
    log(habit, day, (now) => ({ value: clean((now?.value ?? 0) + by) }));
  };
  return (
    <div className="row count" role="group" aria-label={habit.name}>
      <p><span>{habit.name}</span><small>Goal: {withUnit(habit.goal, habit.unit)}</small></p>
      <div className="stepper">
        <button aria-label={`Remove ${step}`} disabled={value === 0} onClick={() => move(-step)}><Minus size={18} aria-hidden /></button>
        <input
          type="number" inputMode="decimal" min={0} max={MAX} step="any" aria-label={`${habit.name}, ${habit.unit}`}
          className={value >= habit.goal ? "met" : ""}
          value={draft ?? (value || "")} placeholder="0"
          onFocus={(e) => e.target.select()}
          onChange={(e) => {
            setDraft(e.target.value);
            log(habit, day, () => ({ value: clean(Number(e.target.value)) }));
          }}
          onBlur={() => setDraft(null)}
        />
        <button aria-label={`Add ${step}`} onClick={() => move(step)}><Plus size={18} aria-hidden /></button>
      </div>
    </div>
  );
}
