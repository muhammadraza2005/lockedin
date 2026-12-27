import { describe, expect, it } from "vitest";
import { addDays, lastDays, localToday, weekStart } from "@/lib/dates";
import { demoData } from "@/lib/demo-data";
import { activeDays, buckets, cumulative, formatNumber, points, pointsByGroup, rangeDays, rawByDay, sinceStart, ticks, togglePick, withoutGroup, withUnit } from "@/lib/stats";
import type { Entry, Habit } from "@/lib/types";

const entry = (day: string, value: number, goal = 5, habit_id = "p"): Entry => ({ habit_id, day, value, goal, items: [] });
const TODAY = "2026-12-27";

describe("cumulative", () => {
  // 103 prayers before the window, then 17 over the last 5 days.
  const values = rawByDay([entry("2026-11-01", 103, 200), ...[5, 3, 0, 4, 5].map((v, i) => entry(addDays(TODAY, i - 4), v))], "p");
  const days = lastDays(TODAY, 5);

  it("goes from 0 to 17, leaving out the 103 from before", () => {
    expect(cumulative(values, days)).toEqual([0, 5, 8, 8, 12, 17]);
  });
  it("shows the full 120 over all time", () => {
    expect(cumulative(values, rangeDays("all", TODAY, "2026-11-01")).at(-1)).toBe(120);
  });
  it("never goes down on a missed day", () => {
    const line = cumulative(values, lastDays(TODAY, 90));
    expect(line.every((v, i) => i === 0 || v >= line[i - 1])).toBe(true);
  });
});

describe("points", () => {
  it("counts 4 of 5 prayers as 0.8 of a day's goal and 4 on its own", () => {
    const four = entry(TODAY, 4);
    expect(points(four)).toBe(0.8);
    expect(rawByDay([four], "p").get(TODAY)).toBe(4);
  });
  it("stops at 1 when the goal is beaten", () => expect(points(entry(TODAY, 40, 10))).toBe(1));
});

describe("a group's day", () => {
  const group = { id: "deen", name: "Deen", color: "blue" as const, position: 0 };
  const habit = (id: string, more: Partial<Habit> = {}): Habit =>
    ({ id, group_id: "deen", name: id, kind: "count", goal: 5, unit: "times", items: [], position: 0, archived: false, created: "2026-12-01", ...more });
  const on = (day: string, entries: Entry[], habits: Habit[]) => pointsByGroup(entries, habits, [group]).get("deen")!.get(day);

  it("is 0.5 for all 5 prayers and no Quran, and 1 for both", () => {
    const habits = [habit("prayers"), habit("quran")];
    const prayers = entry(TODAY, 5, 5, "prayers");
    expect(on(TODAY, [prayers], habits)).toBe(0.5);
    expect(on(TODAY, [prayers, entry(TODAY, 1, 1, "quran")], habits)).toBe(1);
    expect(on(TODAY, [entry(TODAY, 1, 5, "prayers")], habits)).toBe(0.1);
  });
  it("never passes 1, however many habits it has or how far goals are beaten", () => {
    const data = demoData(TODAY);
    for (const days of pointsByGroup(data.entries.map((e) => ({ ...e, value: e.goal * 3 })), data.habits, data.groups).values())
      for (const value of days.values()) expect(value).toBeLessThanOrEqual(1 + 1e-9);
    const full = data.habits.map((h) => entry(TODAY, h.goal, h.goal, h.id));
    for (const days of pointsByGroup(full, data.habits, data.groups).values()) expect(days.get(TODAY)).toBeCloseTo(1, 9);
  });
  it("does not lower earlier days when a habit is added later", () => {
    const habits = [habit("prayers"), habit("fasting", { created: "2026-12-20" })];
    const entries = [entry("2026-12-19", 5, 5, "prayers"), entry("2026-12-20", 5, 5, "prayers")];
    expect(on("2026-12-19", entries, habits)).toBe(1);
    expect(on("2026-12-20", entries, habits)).toBe(0.5);
  });
  it("counts the first habits on days filled in from before the account", () => {
    expect(on("2026-11-28", [entry("2026-11-28", 5, 5, "prayers")], [habit("prayers"), habit("quran")])).toBe(0.5);
  });
  it("counts an archived habit up to its last logged day", () => {
    const habits = [habit("prayers"), habit("quran", { archived: true })];
    const entries = [entry("2026-12-10", 1, 1, "quran"), ...["2026-12-09", "2026-12-11"].map((d) => entry(d, 5, 5, "prayers"))];
    expect(on("2026-12-09", entries, habits)).toBe(0.5);
    expect(on("2026-12-11", entries, habits)).toBe(1);
  });
  it("shows small steps", () => expect([0.04, 0.5, 4.123, 15.72, 120.4].map(formatNumber)).toEqual(["0.04", "0.5", "4.12", "15.7", "120"]));
});

describe("periods", () => {
  it("counts a day once however much was logged", () => {
    expect(activeDays([entry(TODAY, 1), entry(TODAY, 1, 1, "x"), entry("2026-12-25", 1), entry("2026-01-01", 1)], lastDays(TODAY, 20))).toBe(2);
  });
  it("does not count days before the first log as missed", () => {
    expect(sinceStart(lastDays(TODAY, 20), "2026-12-25")).toEqual(["2026-12-25", "2026-12-26", "2026-12-27"]);
    expect(sinceStart(lastDays(TODAY, 20), "2026-01-01")).toHaveLength(20);
    expect(sinceStart(lastDays(TODAY, 20), null)).toHaveLength(20);
  });
  it("crosses month and year ends", () => {
    expect(addDays("2026-12-31", 1)).toBe("2027-01-01");
    expect(addDays("2028-03-01", -1)).toBe("2028-02-29");
  });
  it("uses the local calendar day", () => expect(localToday(new Date(2026, 0, 5, 23, 59))).toBe("2026-01-05"));
  it("starts weeks on Monday", () => {
    expect(weekStart("2026-12-27")).toBe("2026-12-21");
    expect(weekStart("2026-12-21")).toBe("2026-12-21");
  });
  it("groups bars without losing a day", () => {
    for (const [n, count] of [[30, 30], [90, 14], [365, 13]]) {
      const result = buckets(lastDays(TODAY, n));
      expect(result.flatMap((b) => b.days)).toHaveLength(n);
      expect(Math.abs(result.length - count)).toBeLessThanOrEqual(1);
    }
  });
  it("covers 7 days, or everything since the first log", () => {
    expect(rangeDays("7", TODAY, "2026-01-01")).toHaveLength(7);
    expect(rangeDays("all", TODAY, "2026-12-18")).toHaveLength(10);
    expect(rangeDays("all", TODAY, TODAY)).toHaveLength(7);
  });
});

describe("deleting a group", () => {
  it("takes its habits and their history, and leaves every other group alone", () => {
    const data = demoData(TODAY);
    const [target, ...others] = data.groups;
    const kept = data.habits.filter((h) => h.group_id !== target.id);
    const after = withoutGroup(data, target.id);
    expect(after.groups).toEqual(others);
    expect(after.habits).toEqual(kept);
    expect(after.entries).toEqual(data.entries.filter((e) => kept.some((h) => h.id === e.habit_id)));
    expect(after.entries.length).toBeLessThan(data.entries.length);
  });
});

describe("tapping names on the chart", () => {
  const all = ["deen", "study", "health"];
  it("shows only the first one tapped, then adds more", () => {
    expect(togglePick([], "deen", all)).toEqual(["deen"]);
    expect(togglePick(["deen"], "study", all)).toEqual(["deen", "study"]);
  });
  it("goes back to showing all when the last one is tapped off, or all are picked", () => {
    expect(togglePick(["deen"], "deen", all)).toEqual([]);
    expect(togglePick(["deen", "study"], "health", all)).toEqual([]);
  });
});

describe("labels", () => {
  it("covers the data with round ticks", () => {
    expect(ticks(103, 120)).toEqual([100, 105, 110, 115, 120]);
    expect(ticks(0, 0)).toEqual([0, 0.5, 1]);
    expect(ticks(0, 0.8).at(-1)).toBeGreaterThanOrEqual(0.8);
  });
  it("uses the singular for one", () => {
    expect(withUnit(1, "pages")).toBe("1 page");
    expect(withUnit(12, "pages")).toBe("12 pages");
    expect(withUnit(1, "glasses")).toBe("1 glass");
  });
});
