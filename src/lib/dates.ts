// Days are plain YYYY-MM-DD strings in the user's own time zone. The math runs
// in UTC, so daylight saving changes can never skip or repeat a day.

const DAY_MS = 86_400_000;
const pad = (n: number) => String(n).padStart(2, "0");
const toMs = (day: string) => Date.parse(`${day}T00:00:00Z`);

export function localToday(now = new Date()): string {
  return `${now.getFullYear()}-${pad(now.getMonth() + 1)}-${pad(now.getDate())}`;
}

export function addDays(day: string, amount: number): string {
  return new Date(toMs(day) + amount * DAY_MS).toISOString().slice(0, 10);
}

export function daysBetween(from: string, to: string): number {
  return Math.round((toMs(to) - toMs(from)) / DAY_MS);
}

/** The last `count` days, oldest first, ending on `end`. */
export function lastDays(end: string, count: number): string[] {
  return Array.from({ length: count }, (_, i) => addDays(end, i - count + 1));
}

/** The Monday of the week that `day` falls in. */
export function weekStart(day: string): string {
  const weekday = new Date(toMs(day)).getUTCDay();
  return addDays(day, -((weekday + 6) % 7));
}

const format = (options: Intl.DateTimeFormatOptions) => {
  const formatter = new Intl.DateTimeFormat("en-GB", { ...options, timeZone: "UTC" });
  return (day: string) => formatter.format(new Date(toMs(day)));
};

export const longDate = format({ weekday: "long", day: "numeric", month: "long" });
export const shortDate = format({ day: "numeric", month: "short" });
export const shortDateYear = format({ day: "numeric", month: "short", year: "numeric" });
export const weekdayShort = format({ weekday: "short" });
export const monthYear = format({ month: "short", year: "numeric" });
export const dayNumber = (day: string) => String(Number(day.slice(8)));
