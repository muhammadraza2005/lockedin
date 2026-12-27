import { daysBetween, lastDays, monthYear, shortDate, weekStart } from "./dates";
import type { Data, Entry, Group, Habit } from "./types";

/** Day -> amount. Days with nothing logged are simply missing. */
export type DayValues = Map<string, number>;

/** Removes float noise, so 0.8 + 0.8 + 0.8 reads 2.4 and not 2.4000000000000004. */
export const tidy = (n: number) => Math.round(n * 100) / 100;

/** Small numbers keep two decimals, because one prayer can be worth 0.04 of a group's day. */
export const formatNumber = (n: number) =>
  tidy(n).toLocaleString("en-US", { maximumFractionDigits: Math.abs(n) >= 100 ? 0 : Math.abs(n) >= 10 ? 1 : 2 });

/**
 * How much of one habit's daily goal was met: 4 of 5 prayers is 0.8, gym is 1.
 * It stops at 1, so one huge day cannot stand in for a week.
 */
export const points = (entry: Entry) => Math.min(entry.value / entry.goal, 1);

export function rawByDay(entries: Entry[], habitId: string): DayValues {
  return new Map(entries.filter((e) => e.habit_id === habitId).map((e) => [e.day, e.value]));
}

/**
 * Points per day for each group: the average of its habits, so a group is worth at
 * most 1 a day however many habits it has. All 5 prayers but no Quran is 0.5.
 *
 * Only habits you had on that day are averaged, so adding or archiving one later
 * does not change earlier days:
 * - it counts from the day it was added, or first logged if that is earlier
 * - the ones a group began with also count on earlier days you fill in
 * - an archived one stops counting after its last logged day
 */
export function pointsByGroup(entries: Entry[], habits: Habit[], groups: Group[]) {
  const logged = new Map<string, { first: string; last: string }>();
  for (const { habit_id, day } of entries) {
    const seen = logged.get(habit_id);
    logged.set(habit_id, { first: seen && seen.first < day ? seen.first : day, last: seen && seen.last > day ? seen.last : day });
  }
  const groupOf = new Map(habits.map((h) => [h.id, h.group_id]));
  const totals = new Map<string, DayValues>(groups.map((g) => [g.id, new Map()]));
  for (const entry of entries) {
    const days = totals.get(groupOf.get(entry.habit_id) ?? "");
    days?.set(entry.day, (days.get(entry.day) ?? 0) + points(entry));
  }
  for (const [id, days] of totals) {
    const inside = habits.filter((h) => h.group_id === id);
    const began = inside.map((h) => h.created ?? "").sort()[0];
    const spans = inside.map((h) => {
      const created = h.created ?? "";
      const seen = logged.get(h.id);
      return {
        from: created === began ? "" : seen && seen.first < created ? seen.first : created,
        to: h.archived ? (seen?.last ?? "") : "9999",
      };
    });
    for (const [day, total] of days) days.set(day, total / spans.filter((x) => x.from <= day && day <= x.to).length);
  }
  return totals;
}

export const sumOver = (values: DayValues, days: string[]) =>
  tidy(days.reduce((sum, day) => sum + (values.get(day) ?? 0), 0));

/**
 * The rising line. It always starts at 0, so its end is exactly what was done in
 * these days. It has one more point than there are days: the first is the start.
 */
export function cumulative(values: DayValues, days: string[]): number[] {
  let total = 0;
  const line = [0];
  for (const day of days) {
    total += values.get(day) ?? 0;
    line.push(tidy(total));
  }
  return line;
}

/** The data after deleting a group: its habits and everything logged in them go too, as in the database. */
export function withoutGroup(data: Data, id: string): Data {
  const gone = new Set(data.habits.filter((h) => h.group_id === id).map((h) => h.id));
  return {
    groups: data.groups.filter((g) => g.id !== id),
    habits: data.habits.filter((h) => !gone.has(h.id)),
    entries: data.entries.filter((e) => !gone.has(e.habit_id)),
  };
}

export function activeDays(entries: Entry[], days: string[]): number {
  const wanted = new Set(days);
  return new Set(entries.filter((e) => wanted.has(e.day)).map((e) => e.day)).size;
}

export const firstDay = (entries: Entry[]): string | null =>
  entries.reduce<string | null>((min, e) => (min === null || e.day < min ? e.day : min), null);

/**
 * Drops days before the first log, so someone on day 3 reads "3 of 3 days"
 * and not "3 of 20". Days from before you started are not days you missed.
 */
export const sinceStart = (days: string[], first: string | null) => (first ? days.filter((d) => d >= first) : days);

/**
 * Tapping a name on the chart. Nothing picked means every line shows. The first
 * tap shows only that line, more taps add lines, and tapping a picked one removes
 * it. Picking all of them is the same as picking none.
 */
export function togglePick(picked: string[], id: string, all: string[]): string[] {
  const next = picked.includes(id) ? picked.filter((x) => x !== id) : [...picked, id];
  return all.every((x) => next.includes(x)) ? [] : next;
}

export type Bucket = { key: string; label: string; days: string[] };

/** Bars per day for short periods, per week or per month once days get too thin. */
export function buckets(days: string[], minimum: "day" | "week" = "day"): Bucket[] {
  const size = days.length > 190 ? "month" : days.length > 31 || minimum === "week" ? "week" : "day";
  const result: Bucket[] = [];
  for (const day of days) {
    const key = size === "day" ? day : size === "week" ? weekStart(day) : day.slice(0, 7);
    const last = result.at(-1);
    if (last?.key === key) last.days.push(day);
    else
      result.push({
        key,
        label: size === "month" ? monthYear(day) : size === "week" ? `Week of ${shortDate(key)}` : shortDate(day),
        days: [day],
      });
  }
  return result;
}

export const RANGES = [
  { id: "7", label: "7 days" },
  { id: "all", label: "All" },
] as const;
export type RangeId = (typeof RANGES)[number]["id"];

/** The last 7 days, or every day since the first log. Never fewer than 7, so a new chart has room. */
export function rangeDays(range: RangeId, today: string, first: string | null): string[] {
  const history = first ? daysBetween(first, today) + 1 : 0;
  return lastDays(today, range === "all" ? Math.max(history, 7) : 7);
}

/** Round axis ticks that cover min to max, such as 100, 105, 110, 115, 120. */
export function ticks(min: number, max: number, target = 4): number[] {
  if (max <= min) max = min + 1;
  const rough = (max - min) / target;
  const power = 10 ** Math.floor(Math.log10(rough));
  const step = [1, 2, 5, 10].map((m) => m * power).find((s) => s >= rough) ?? rough;
  const start = Math.floor(min / step + 1e-9) * step;
  const result = [tidy(start)];
  while (result[result.length - 1] < max - 1e-9) result.push(tidy(start + result.length * step));
  return result;
}

/** "1 page", "12 pages", "1 glass". Units are stored in the plural. */
export const withUnit = (value: number, unit: string) => {
  const one = unit.replace(/(ss|sh|ch|x)es$/, "$1").replace(/([^s])s$/, "$1");
  return `${formatNumber(value)} ${tidy(value) === 1 ? one : unit}`;
};
