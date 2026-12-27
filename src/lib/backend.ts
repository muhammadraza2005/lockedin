import { demoData } from "./demo-data";
import { localToday } from "./dates";
import { createClient } from "./supabase/client";
import type { Data, Entry, Group, Habit } from "./types";

/** Everything the app can save. The demo and the real app only differ here. */
export interface Backend {
  load(): Promise<Data>;
  saveEntry(entry: Entry): Promise<void>;
  removeEntry(habitId: string, day: string): Promise<void>;
  saveGroups(groups: Group[]): Promise<void>;
  removeGroup(id: string): Promise<void>;
  saveHabits(habits: Habit[]): Promise<void>;
  removeHabit(id: string): Promise<void>;
}

/** Sample data in memory. Nothing leaves the page and a refresh starts over. */
export function demoBackend(): Backend {
  const nothing = async () => {};
  return {
    load: async () => demoData(localToday()),
    saveEntry: nothing,
    removeEntry: nothing,
    saveGroups: nothing,
    removeGroup: nothing,
    saveHabits: nothing,
    removeHabit: nothing,
  };
}

const GROUP_FIELDS = "id, name, color, position";
const HABIT_FIELDS = "id, group_id, name, kind, goal, unit, items, position, archived, created_at";
const ENTRY_FIELDS = "habit_id, day, value, goal, items";

/**
 * Only the columns the habits table has. "created" must be missing, not just
 * undefined: Supabase sends every key's name and rejects ones it does not know.
 */
export const habitRow = ({ id, group_id, name, kind, goal, unit, items, position, archived }: Habit) =>
  ({ id, group_id, name, kind, goal, unit, items, position, archived });

export function supabaseBackend(): Backend {
  const db = createClient();
  const check = ({ error }: { error: { message: string } | null }) => {
    if (error) throw new Error(error.message);
  };

  // Supabase returns at most 1,000 rows per request, which is about two months
  // of logs, so entries are read page by page until none are left.
  async function allEntries(): Promise<Entry[]> {
    const rows: Entry[] = [];
    for (;;) {
      const result = await db
        .from("entries")
        .select(ENTRY_FIELDS, { count: "exact" })
        .order("day")
        .order("habit_id")
        .range(rows.length, rows.length + 999);
      check(result);
      const page = (result.data ?? []) as Entry[];
      rows.push(...page.map((e) => ({ ...e, value: Number(e.value), goal: Number(e.goal) })));
      if (!page.length || rows.length >= (result.count ?? 0)) return rows;
    }
  }

  return {
    async load() {
      const [groups, habits, entries] = await Promise.all([
        db.from("habit_groups").select(GROUP_FIELDS).order("position"),
        db.from("habits").select(HABIT_FIELDS).order("position"),
        allEntries(),
      ]);
      check(groups);
      check(habits);
      return {
        groups: groups.data as Group[],
        habits: (habits.data as (Habit & { created_at: string })[]).map(({ created_at, ...h }) => ({ ...h, goal: Number(h.goal), created: localToday(new Date(created_at)) })),
        entries,
      };
    },
    async saveEntry(entry) {
      check(await db.from("entries").upsert({ ...entry, updated_at: new Date().toISOString() }, { onConflict: "habit_id,day" }));
    },
    async removeEntry(habitId, day) {
      check(await db.from("entries").delete().eq("habit_id", habitId).eq("day", day));
    },
    async saveGroups(groups) {
      check(await db.from("habit_groups").upsert(groups));
    },
    async removeGroup(id) {
      check(await db.from("habit_groups").delete().eq("id", id));
    },
    async saveHabits(habits) {
      check(await db.from("habits").upsert(habits.map(habitRow)));
    },
    async removeHabit(id) {
      check(await db.from("habits").delete().eq("id", id));
    },
  };
}
