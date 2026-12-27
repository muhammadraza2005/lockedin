"use client";

import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState } from "react";
import { demoBackend, supabaseBackend, type Backend } from "@/lib/backend";
import { localToday } from "@/lib/dates";
import type { Data, Entry, Group, Habit } from "@/lib/types";

type Store = Data & {
  mode: "live" | "demo";
  /** Prefix for links: /app or /demo. */
  base: string;
  email: string | null;
  today: string;
  /** The day being filled in on the Today page. */
  day: string;
  setDay: (day: string) => void;
  /** Sets one habit for one day. `change` gets the latest entry, so fast taps never clash. */
  log: (habit: Habit, day: string, change: (current: Entry | undefined) => { value: number; items?: string[] }) => void;
  saveGroups: (groups: Group[]) => Promise<boolean>;
  removeGroup: (id: string) => Promise<boolean>;
  saveHabits: (habits: Habit[]) => Promise<boolean>;
  removeHabit: (id: string) => Promise<boolean>;
  setup: (data: Omit<Data, "entries">) => Promise<boolean>;
};

const Context = createContext<Store | null>(null);

export function useStore(): Store {
  const store = useContext(Context);
  if (!store) throw new Error("useStore needs a StoreProvider above it");
  return store;
}

const byPosition = (a: { position: number }, b: { position: number }) => a.position - b.position;
const merge = <T extends { id: string; position: number }>(old: T[], changed: T[]) => {
  const map = new Map(old.map((x) => [x.id, x]));
  changed.forEach((x) => map.set(x.id, x));
  return [...map.values()].sort(byPosition);
};
const withEntry = (entries: Entry[], habitId: string, day: string, entry: Entry | undefined) => {
  const rest = entries.filter((e) => e.habit_id !== habitId || e.day !== day);
  return entry ? [...rest, entry] : rest;
};

export function StoreProvider({ mode, email, children }: { mode: "live" | "demo"; email: string | null; children: React.ReactNode }) {
  const backend = useMemo<Backend>(() => (mode === "demo" ? demoBackend() : supabaseBackend()), [mode]);
  const [data, setData] = useState<Data | null>(null);
  const [failed, setFailed] = useState(false);
  const [attempt, setAttempt] = useState(0);
  const [error, setError] = useState<string | null>(null);
  const [today, setToday] = useState(() => localToday());
  const [day, setDay] = useState(today);

  // The newest data, readable straight away inside event handlers.
  const latest = useRef<Data | null>(null);
  const update = useCallback((next: Data) => {
    latest.current = next;
    setData(next);
  }, []);

  useEffect(() => {
    let active = true;
    backend.load().then(
      (loaded) => active && update(loaded),
      () => active && setFailed(true),
    );
    return () => {
      active = false;
    };
  }, [backend, attempt, update]);

  // An installed app can stay open overnight, so move to the new day when it does.
  useEffect(() => {
    let shown = localToday();
    const refresh = () => {
      const now = localToday();
      if (now === shown) return;
      const old = shown;
      shown = now;
      setToday(now);
      setDay((selected) => (selected === old ? now : selected));
    };
    const timer = setInterval(refresh, 30_000);
    document.addEventListener("visibilitychange", refresh);
    return () => {
      clearInterval(timer);
      document.removeEventListener("visibilitychange", refresh);
    };
  }, []);

  // One save at a time per habit and day. Taps made while saving collapse into a
  // single follow-up save, so an older value can never overwrite a newer one.
  const queue = useRef(new Map<string, { saved: Entry | undefined; dirty: boolean }>());

  const log = useCallback<Store["log"]>(
    (habit, onDay, change) => {
      const now = latest.current;
      if (!now) return;
      const find = () => latest.current?.entries.find((e) => e.habit_id === habit.id && e.day === onDay);
      const current = find();
      const { value, items = [] } = change(current);
      const next = value > 0 ? { habit_id: habit.id, day: onDay, value, items, goal: current?.goal ?? habit.goal } : undefined;
      // Editing today follows the current goal. Editing the past keeps that day's goal.
      if (next && onDay === localToday()) next.goal = habit.goal;
      update({ ...now, entries: withEntry(now.entries, habit.id, onDay, next) });

      const key = `${habit.id} ${onDay}`;
      const job = queue.current.get(key);
      if (job) {
        job.dirty = true;
        return;
      }
      const run = { saved: current, dirty: true };
      queue.current.set(key, run);
      void (async () => {
        try {
          while (run.dirty) {
            run.dirty = false;
            const target = find();
            if (target) await backend.saveEntry(target);
            else await backend.removeEntry(habit.id, onDay);
            run.saved = target;
          }
        } catch {
          // Show what is really saved, not what we hoped to save.
          if (latest.current) update({ ...latest.current, entries: withEntry(latest.current.entries, habit.id, onDay, run.saved) });
          setError(`Could not save "${habit.name}". Check your connection and try again.`);
        } finally {
          queue.current.delete(key);
        }
      })();
    },
    [backend, update],
  );

  // Changes to groups and habits show up only after the database accepts them.
  const attemptSave = useCallback(
    async (save: () => Promise<void>, apply: (now: Data) => Data) => {
      try {
        await save();
        if (latest.current) update(apply(latest.current));
        return true;
      } catch {
        setError("Could not save that change. Check your connection and try again.");
        return false;
      }
    },
    [update],
  );

  const actions = useMemo(
    () => ({
      saveGroups: (groups: Group[]) =>
        attemptSave(() => backend.saveGroups(groups), (now) => ({ ...now, groups: merge(now.groups, groups) })),
      removeGroup: (id: string) =>
        attemptSave(() => backend.removeGroup(id), (now) => ({ ...now, groups: now.groups.filter((g) => g.id !== id) })),
      saveHabits: (habits: Habit[]) =>
        attemptSave(() => backend.saveHabits(habits), (now) => ({ ...now, habits: merge(now.habits, habits) })),
      removeHabit: (id: string) =>
        attemptSave(() => backend.removeHabit(id), (now) => ({
          ...now,
          habits: now.habits.filter((h) => h.id !== id),
          entries: now.entries.filter((e) => e.habit_id !== id),
        })),
      setup: ({ groups, habits }: Omit<Data, "entries">) =>
        attemptSave(
          async () => {
            await backend.saveGroups(groups);
            try {
              await backend.saveHabits(habits);
            } catch (problem) {
              // Do not leave empty groups behind if the second half fails.
              await Promise.allSettled(groups.map((g) => backend.removeGroup(g.id)));
              throw problem;
            }
          },
          (now) => ({ ...now, groups: merge(now.groups, groups), habits: merge(now.habits, habits) }),
        ),
    }),
    [attemptSave, backend],
  );

  const store = useMemo<Store | null>(
    () => data && { ...data, ...actions, mode, base: mode === "demo" ? "/demo" : "/app", email, today, day, setDay, log },
    [data, actions, mode, email, today, day, log],
  );

  if (failed && !store)
    return (
      <div className="state" role="alert">
        <h1>Your data did not load</h1>
        <p>Check your connection. If this is a new setup, make sure the SQL file was run in Supabase.</p>
        <button
          className="btn green"
          onClick={() => {
            setFailed(false);
            setAttempt((n) => n + 1);
          }}
        >
          Try again
        </button>
      </div>
    );

  if (!store)
    return (
      <div className="state" role="status">
        <p>Loading your days</p>
      </div>
    );

  return (
    <Context.Provider value={store}>
      {children}
      {error && (
        <div className="toast" role="alert">
          <span>{error}</span>
          <button className="link" onClick={() => setError(null)}>
            Dismiss
          </button>
        </div>
      )}
    </Context.Provider>
  );
}
