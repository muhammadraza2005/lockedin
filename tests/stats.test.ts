import { describe, expect, it } from "vitest";
import { buildFromCatalog } from "@/lib/catalog";
import { addDays, lastDays, localToday, weekStart } from "@/lib/dates";
import { activeDays, buckets, cumulative, pickRange, points, pointsByGroup, rangeDays, rawByDay, sinceStart, ticks, togglePick, usefulRanges, withUnit } from "@/lib/stats";
import type { Entry } from "@/lib/types";

const entry = (day: string, value: number, goal = 5, habit_id = "p"): Entry => ({ habit_id, day, value, goal, items: [] });
const TODAY = "2026-12-27";

describe("cumulative", () => {
  // 103 prayers before the window, then 17 over the last 5 days.
  const values = rawByDay([entry("2026-11-01", 103, 200), ...[5, 3, 0, 4, 5].map((v, i) => entry(addDays(TODAY, i - 4), v))], "p");
  const days = lastDays(TODAY, 5);

  it("goes from 103 to 120 as a running total", () => {
    expect(cumulative(values, days, false)).toEqual([103, 108, 111, 111, 115, 120]);
  });
  it("goes from 0 to 17 when only counting the period", () => {
    expect(cumulative(values, days, true)).toEqual([0, 5, 8, 8, 12, 17]);
  });
  it("never goes down on a missed day", () => {
    const line = cumulative(values, lastDays(TODAY, 90), false);
    expect(line.every((v, i) => i === 0 || v >= line[i - 1])).toBe(true);
  });
});

describe("points", () => {
  it("counts 4 of 5 prayers as 0.8 on the combined chart and 4 on its own", () => {
    const four = entry(TODAY, 4);
    expect(points(four)).toBe(0.8);
    expect(rawByDay([four], "p").get(TODAY)).toBe(4);
  });
  it("stops at 1 when the goal is beaten", () => expect(points(entry(TODAY, 40, 10))).toBe(1));
  it("adds up every habit in a group", () => {
    const { groups, habits } = buildFromCatalog(new Set(["Gym", "Football", "Read a book"]));
    const byGroup = pointsByGroup(
      [entry(TODAY, 1, 1, habits[0].id), entry(TODAY, 1, 1, habits[1].id), entry(TODAY, 5, 10, habits[2].id)], habits, groups);
    expect(groups.map((g) => [g.name, byGroup.get(g.id)!.get(TODAY)])).toEqual([["Health", 2], ["Growth", 0.5]]);
  });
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
  it("starts All at the first log", () => expect(rangeDays("all", TODAY, "2026-12-18")).toHaveLength(10));
});

describe("which periods are offered", () => {
  const ids = (days: number) => usefulRanges(TODAY, addDays(TODAY, 1 - days)).map((r) => r.id);
  it("only offers periods that would change the chart", () => {
    expect(ids(1)).toEqual(["all"]);
    expect(ids(5)).toEqual(["all"]);
    expect(ids(6)).toEqual(["5", "all"]);
    expect(ids(31)).toEqual(["5", "7", "30", "all"]);
    expect(ids(400)).toEqual(["5", "7", "30", "90", "365", "all"]);
    expect(usefulRanges(TODAY, null).map((r) => r.id)).toEqual(["all"]);
  });
  it("starts on 30 days once there is enough history, and on All before that", () => {
    expect(pickRange(null, usefulRanges(TODAY, "2026-12-20"))).toBe("all");
    expect(pickRange(null, usefulRanges(TODAY, "2026-10-01"))).toBe("30");
    expect(pickRange("5", usefulRanges(TODAY, "2026-10-01"))).toBe("5");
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
