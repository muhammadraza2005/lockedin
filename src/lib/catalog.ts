import type { Color, Data, Kind } from "./types";

type HabitTemplate = {
  name: string;
  kind: Kind;
  goal?: number;
  unit: string;
  items?: string[];
  /** Ticked by default on the setup screen. */
  suggested?: boolean;
};

export type GroupTemplate = { name: string; color: Color; habits: HabitTemplate[] };

export const CATALOG: GroupTemplate[] = [
  {
    name: "Deen",
    color: "blue",
    habits: [
      { name: "Prayers", kind: "checklist", unit: "prayers", items: ["Fajr", "Dhuhr", "Asr", "Maghrib", "Isha"], suggested: true },
      { name: "Read Quran", kind: "check", unit: "days", suggested: true },
      { name: "Adhkar", kind: "checklist", unit: "times", items: ["Morning", "Evening"], suggested: true },
      { name: "Gave sadaqah", kind: "check", unit: "days" },
      { name: "Time with family", kind: "check", unit: "days", suggested: true },
    ],
  },
  {
    name: "Study and career",
    color: "ink",
    habits: [
      { name: "Study", kind: "count", goal: 60, unit: "minutes", suggested: true },
      { name: "Pushed code to GitHub", kind: "check", unit: "days", suggested: true },
      { name: "Job applications", kind: "count", goal: 1, unit: "applications", suggested: true },
      { name: "Posted on LinkedIn", kind: "check", unit: "days", suggested: true },
    ],
  },
  {
    name: "Health",
    color: "green",
    habits: [
      { name: "Gym", kind: "check", unit: "sessions", suggested: true },
      { name: "Football", kind: "check", unit: "sessions", suggested: true },
      { name: "Running", kind: "check", unit: "runs", suggested: true },
      { name: "Slept 7+ hours", kind: "check", unit: "nights", suggested: true },
      { name: "Water", kind: "count", goal: 8, unit: "glasses" },
      { name: "No junk food", kind: "check", unit: "days" },
    ],
  },
  {
    name: "Growth",
    color: "orange",
    habits: [
      { name: "Read a book", kind: "count", goal: 10, unit: "pages", suggested: true },
      { name: "Learn a new skill", kind: "count", goal: 30, unit: "minutes" },
      { name: "Journal", kind: "check", unit: "days" },
    ],
  },
  {
    name: "Discipline",
    color: "pink",
    habits: [
      { name: "Woke up on time", kind: "check", unit: "days", suggested: true },
      { name: "Low social media", kind: "check", unit: "days", suggested: true },
      { name: "Planned tomorrow", kind: "check", unit: "days" },
    ],
  },
];

/** `crypto.randomUUID` is missing on plain http, such as testing on a phone over Wi-Fi. */
export function newId(): string {
  if (typeof crypto.randomUUID === "function") return crypto.randomUUID();
  const b = crypto.getRandomValues(new Uint8Array(16));
  b[6] = (b[6] & 0x0f) | 0x40;
  b[8] = (b[8] & 0x3f) | 0x80;
  const hex = Array.from(b, (x) => x.toString(16).padStart(2, "0")).join("");
  return hex.replace(/^(.{8})(.{4})(.{4})(.{4})(.{12})$/, "$1-$2-$3-$4-$5");
}

/** Turns the chosen habit names into rows. Groups with nothing chosen are left out. */
export function buildFromCatalog(chosen: Set<string>, id: () => string = newId): Omit<Data, "entries"> {
  const groups: Data["groups"] = [];
  const habits: Data["habits"] = [];
  for (const template of CATALOG) {
    const picked = template.habits.filter((h) => chosen.has(h.name));
    if (!picked.length) continue;
    const group = { id: id(), name: template.name, color: template.color, position: groups.length };
    groups.push(group);
    picked.forEach((h, position) =>
      habits.push({
        id: id(),
        group_id: group.id,
        name: h.name,
        kind: h.kind,
        goal: h.kind === "checklist" ? h.items!.length : (h.goal ?? 1),
        unit: h.unit,
        items: h.items ?? [],
        position,
        archived: false,
      }),
    );
  }
  return { groups, habits };
}
