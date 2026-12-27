import type { Data } from "./types";

/** Quotes a cell. A leading = + - @ gets an apostrophe so spreadsheets never run it as a formula. */
const cell = (value: string | number) => {
  const text = typeof value === "string" && /^[=+\-@\t\r]/.test(value) ? `'${value}` : String(value);
  return `"${text.replaceAll('"', '""')}"`;
};

export function toCsv({ groups, habits, entries }: Data): string {
  const rows = [...entries]
    .sort((a, b) => a.day.localeCompare(b.day))
    .map((e) => {
      const habit = habits.find((h) => h.id === e.habit_id);
      const group = groups.find((g) => g.id === habit?.group_id);
      return [e.day, group?.name ?? "", habit?.name ?? "", e.value, habit?.unit ?? "", e.goal, e.items.join(", ")].map(cell).join(",");
    });
  return ["day,group,habit,amount,unit,goal,parts", ...rows].join("\r\n");
}
