export const COLORS = ["blue", "ink", "green", "orange", "pink"] as const;
export type Preset = (typeof COLORS)[number];
/** A ready-made color, or any color from the wheel as #rrggbb. */
export type Color = Preset | `#${string}`;

export type Kind = "check" | "count" | "checklist";

export type Group = { id: string; name: string; color: Color; position: number };

export type Habit = {
  id: string;
  group_id: string;
  name: string;
  kind: Kind;
  /** What a full day looks like: 1 for a check, 5 for five prayers, 10 for ten pages. */
  goal: number;
  unit: string;
  /** Named parts, only used by checklists. */
  items: string[];
  position: number;
  archived: boolean;
  /** Local day it was added. Missing means it was there from the start. The database sets it. */
  created?: string;
};

export type Entry = {
  habit_id: string;
  /** Local calendar day, YYYY-MM-DD. */
  day: string;
  value: number;
  /** The goal on that day, so changing a goal later never rewrites the past. */
  goal: number;
  items: string[];
};

export type Data = { groups: Group[]; habits: Habit[]; entries: Entry[] };
