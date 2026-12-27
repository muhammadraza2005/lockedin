import { buildFromCatalog, CATALOG } from "./catalog";
import { lastDays } from "./dates";
import type { Data, Entry } from "./types";

// How often the made-up demo person does each habit. Anything unlisted is 0.5.
const CHANCE: Record<string, number> = {
  Prayers: 0.8, "Read Quran": 0.62, Adhkar: 0.45, "Gave sadaqah": 0.15, Study: 0.6,
  "Pushed code to GitHub": 0.55, "Job applications": 0.35, "Posted on LinkedIn": 0.16,
  Gym: 0.45, Football: 0.2, Running: 0.22, "Read a book": 0.48, Journal: 0.3,
};

/** Sample data for the demo. The same seed always gives the same history. */
export function demoData(today: string, length = 75): Data {
  let seed = 21;
  const random = () => {
    seed = (seed * 16807) % 2147483647;
    return seed / 2147483647;
  };
  let next = 0;
  const { groups, habits } = buildFromCatalog(
    new Set(CATALOG.flatMap((g) => g.habits.map((h) => h.name))),
    () => `demo-${next++}`,
  );
  const entries: Entry[] = [];
  lastDays(today, length).forEach((day, index) => {
    // Some days get missed completely. Today starts empty so there is something to tap.
    if (random() < 0.13 || index === length - 1) return;
    for (const habit of habits) {
      const chance = CHANCE[habit.name] ?? 0.5;
      let items: string[] = [];
      let value = 0;
      if (habit.kind === "checklist") {
        items = habit.items.filter((_, i) => random() < chance - (i === 0 ? 0.2 : 0));
        value = items.length;
      } else if (random() < chance) {
        value = habit.kind === "check" ? 1 : Math.max(1, Math.round(habit.goal * (0.4 + random())));
      }
      if (value > 0) entries.push({ habit_id: habit.id, day, value, goal: habit.goal, items });
    }
  });
  return { groups, habits, entries };
}
