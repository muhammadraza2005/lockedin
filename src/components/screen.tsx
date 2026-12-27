"use client";

import { HabitView } from "./habit-view";
import { ManageView } from "./manage-view";
import { Onboarding } from "./onboarding";
import { ProgressView } from "./progress-view";
import { SettingsView } from "./settings-view";
import { useStore } from "./store";
import { TodayView } from "./today-view";

/** Picks the screen for a URL. /app and /demo share all of them. */
export function Screen({ path }: { path: string[] }) {
  const { habits, groups } = useStore();
  const [name, id] = path;
  if (name === "settings") return <SettingsView />;
  if (!habits.length && !groups.length) return <Onboarding />;
  if (name === "progress") return <ProgressView />;
  if (name === "habits") return <ManageView />;
  if (name === "habit") return <HabitView id={id} />;
  return <TodayView />;
}
