"use client";

import { ArrowDown, ArrowUp, ChevronRight, Pencil, Plus } from "lucide-react";
import { useEffect, useRef, useState } from "react";
import { newId } from "@/lib/catalog";
import { difference, nextColor } from "@/lib/color";
import { withUnit } from "@/lib/stats";
import { type Group, type Habit, type Kind } from "@/lib/types";
import { ColorPicker } from "./color-picker";
import { useStore } from "./store";
import { Dialog, Dot, Segmented } from "./ui";

type Editing =
  | { type: "habit"; habit: Habit; isNew: boolean }
  | { type: "group"; group: Group; isNew: boolean }
  | null;

const describe = (h: Habit) =>
  h.kind === "check" ? "Done or not done" : h.kind === "checklist" ? h.items.join(", ") : `Goal: ${withUnit(h.goal, h.unit)} a day`;

export function ManageView() {
  const { habits, groups, today, saveHabits, saveGroups } = useStore();
  const [editing, setEditing] = useState<Editing>(null);
  const [moving, setMoving] = useState(false);
  const archived = habits.filter((h) => h.archived);
  const close = () => setEditing(null);
  const end = (list: { position: number }[]) => Math.max(-1, ...list.map((x) => x.position)) + 1;

  const addHabit = (group: Group) =>
    setEditing({
      type: "habit",
      isNew: true,
      habit: { id: newId(), group_id: group.id, name: "", kind: "check", goal: 1, unit: "days", items: [], position: end(habits.filter((h) => h.group_id === group.id)), archived: false, created: today },
    });

  // Renumbers the whole list, so positions stay clean whatever they were before.
  function swap<T extends { position: number }>(list: T[], index: number, by: number): T[] {
    const next = [...list];
    [next[index], next[index + by]] = [next[index + by], next[index]];
    return next.map((x, position) => ({ ...x, position }));
  }

  return (
    <div className="manage">
      <header className="head">
        <h1>Habits<button className="btn sm" aria-pressed={moving} onClick={() => setMoving(!moving)}>{moving ? "Done" : "Change order"}</button></h1>
        <p>{moving ? "Use the arrows to move things up or down." : "Tap a habit to edit it. Each group is one colored line on your chart."}</p>
      </header>
      {groups.map((g, gi) => {
        const list = habits.filter((h) => h.group_id === g.id && !h.archived);
        return (
          <section key={g.id} className="card group" aria-label={g.name}>
            <h2>
              <Dot color={g.color} />{g.name}
              <span className="tools">
                {moving ? (
                  <Arrows name={g.name} first={gi === 0} last={gi === groups.length - 1} move={(by) => saveGroups(swap(groups, gi, by))} />
                ) : (
                  <button className="icon" aria-label={`Edit group ${g.name}`} onClick={() => setEditing({ type: "group", group: g, isNew: false })}><Pencil size={17} aria-hidden /></button>
                )}
              </span>
            </h2>
            {list.map((h, i) =>
              moving ? (
                <div className="row item" key={h.id}>
                  <p>{h.name}</p>
                  <span className="tools"><Arrows name={h.name} first={i === 0} last={i === list.length - 1} move={(by) => saveHabits(swap(list, i, by))} /></span>
                </div>
              ) : (
                <button className="row item" key={h.id} aria-label={`Edit ${h.name}`} onClick={() => setEditing({ type: "habit", habit: h, isNew: false })}>
                  <span>{h.name}<small>{describe(h)}</small></span>
                  <ChevronRight size={18} aria-hidden />
                </button>
              ),
            )}
            {!moving && <button className="add" onClick={() => addHabit(g)}><Plus size={18} aria-hidden />Add a habit</button>}
          </section>
        );
      })}
      <button className="btn" onClick={() => setEditing({ type: "group", isNew: true, group: { id: newId(), name: "", color: nextColor(groups.map((g) => g.color)), position: end(groups) } })}>
        Add a group
      </button>

      {archived.length > 0 && (
        <section className="card group">
          <h2>Archived</h2>
          <p className="muted">Hidden from Today. Their history still counts on your charts.</p>
          {archived.map((h) => (
            <div className="row item" key={h.id}>
              <p><span>{h.name}</span></p>
              <span className="tools">
                <button className="btn sm" onClick={() => saveHabits([{ ...h, archived: false }])}>Restore</button>
                <button className="icon" aria-label={`Edit ${h.name}`} onClick={() => setEditing({ type: "habit", habit: h, isNew: false })}><Pencil size={17} aria-hidden /></button>
              </span>
            </div>
          ))}
        </section>
      )}

      {editing?.type === "habit" && <HabitForm key={editing.habit.id} habit={editing.habit} isNew={editing.isNew} onClose={close} />}
      {editing?.type === "group" && <GroupForm key={editing.group.id} group={editing.group} isNew={editing.isNew} onClose={close} />}
    </div>
  );
}

function Arrows({ name, first, last, move }: { name: string; first: boolean; last: boolean; move: (by: -1 | 1) => void }) {
  return (
    <>
      <button className="icon" aria-label={`Move ${name} up`} disabled={first} onClick={() => move(-1)}><ArrowUp size={18} aria-hidden /></button>
      <button className="icon" aria-label={`Move ${name} down`} disabled={last} onClick={() => move(1)}><ArrowDown size={18} aria-hidden /></button>
    </>
  );
}

const KINDS: { id: Kind; label: string }[] = [
  { id: "check", label: "Yes or no" },
  { id: "count", label: "A number" },
  { id: "checklist", label: "A checklist" },
];

function HabitForm({ habit, isNew, onClose }: { habit: Habit; isNew: boolean; onClose: () => void }) {
  const { groups, entries, saveHabits, removeHabit } = useStore();
  const [form, setForm] = useState({ ...habit, goalText: String(habit.goal), itemsText: habit.items.join(", ") });
  const [problem, setProblem] = useState("");
  const [confirming, setConfirming] = useState(false);
  const [busy, setBusy] = useState(false);
  const logged = entries.filter((e) => e.habit_id === habit.id).length;
  const set = (change: Partial<typeof form>) => setForm((f) => ({ ...f, ...change }));
  const run = async (work: Promise<boolean>) => {
    setBusy(true);
    if (await work) onClose();
    else setBusy(false);
  };

  const submit = (e: React.FormEvent) => {
    e.preventDefault();
    const items = form.kind === "checklist" ? [...new Set(form.itemsText.split(",").map((i) => i.trim()).filter(Boolean))] : [];
    const goal = form.kind === "check" ? 1 : form.kind === "checklist" ? items.length : Number(form.goalText);
    if (!form.name.trim()) return setProblem("Give the habit a name.");
    if (form.kind === "checklist" && (items.length < 1 || items.length > 12)) return setProblem("Add between 1 and 12 items, separated by commas.");
    if (!(goal >= 0.01 && goal <= 99_999)) return setProblem("The goal must be a number above 0.");
    if (!form.unit.trim()) return setProblem("Say what you are counting, such as pages.");
    void run(saveHabits([{ id: habit.id, group_id: form.group_id, name: form.name.trim(), kind: form.kind, goal, unit: form.unit.trim(), items, position: habit.position, archived: habit.archived, created: habit.created }]));
  };

  return (
    <Dialog title={isNew ? "New habit" : "Edit habit"} onClose={onClose}>
      <form onSubmit={submit}>
        <label>Name<input value={form.name} maxLength={60} autoFocus onChange={(e) => set({ name: e.target.value })} /></label>
        <label>Group
          <select value={form.group_id} onChange={(e) => set({ group_id: e.target.value })}>
            {groups.map((g) => <option key={g.id} value={g.id}>{g.name}</option>)}
          </select>
        </label>
        {isNew && (
          <div className="field"><span>How you log it</span>
            <Segmented label="How you log it" options={KINDS} value={form.kind} onChange={(kind) => set({ kind, unit: kind === "check" ? "days" : kind === "count" ? "minutes" : "times", goalText: kind === "count" ? "30" : "1" })} />
          </div>
        )}
        {form.kind === "checklist" && <label>Items, separated by commas<input value={form.itemsText} placeholder="Morning, Evening" onChange={(e) => set({ itemsText: e.target.value })} /></label>}
        <div className="two">
          {form.kind === "count" && <label>Daily goal<input type="number" inputMode="decimal" step="any" value={form.goalText} onChange={(e) => set({ goalText: e.target.value })} /></label>}
          <label>Counted in<input value={form.unit} maxLength={20} placeholder="pages" onChange={(e) => set({ unit: e.target.value })} /></label>
        </div>
        {problem && <p className="problem" role="alert">{problem}</p>}
        <div className="actions">
          <button className="btn green" disabled={busy}>{isNew ? "Add habit" : "Save"}</button>
          <button type="button" className="btn" onClick={onClose}>Cancel</button>
        </div>
      </form>
      {!isNew && (
        <div className="danger">
          {confirming ? (
            <>
              <p>Delete &ldquo;{habit.name}&rdquo; and its {logged} logged {logged === 1 ? "day" : "days"}? This cannot be undone.</p>
              <button className="btn red sm" disabled={busy} onClick={() => run(removeHabit(habit.id))}>Delete for good</button>
              <button className="btn sm" onClick={() => setConfirming(false)}>Keep it</button>
            </>
          ) : (
            <>
              {!habit.archived && <button className="link" disabled={busy} onClick={() => run(saveHabits([{ ...habit, archived: true }]))}>Archive, keep history</button>}
              <button className="link" onClick={() => setConfirming(true)}>Delete</button>
            </>
          )}
        </div>
      )}
    </Dialog>
  );
}

function GroupForm({ group, isNew, onClose }: { group: Group; isNew: boolean; onClose: () => void }) {
  const { groups, habits, entries, saveGroups, removeGroup } = useStore();
  const [name, setName] = useState(group.name);
  const [color, setColor] = useState(group.color);
  const [problem, setProblem] = useState("");
  const [busy, setBusy] = useState(false);
  const [confirming, setConfirming] = useState(false);
  const inside = habits.filter((h) => h.group_id === group.id);
  const logged = new Set(entries.filter((e) => inside.some((h) => h.id === e.habit_id)).map((e) => e.day)).size;
  const alike = groups.find((g) => g.id !== group.id && difference(g.color, color) < 0.08);
  const run = async (work: Promise<boolean>) => {
    setBusy(true);
    setProblem("");
    if (await work) return onClose();
    setBusy(false);
    setProblem(`Could not save. Check your connection and try again.${color.startsWith("#") ? " If it keeps failing, pick a ready-made color." : ""}`);
  };
  const remove = async () => {
    setBusy(true);
    setProblem("");
    if (await removeGroup(group.id)) return onClose();
    setBusy(false);
    setProblem("Could not delete it. Check your connection and try again.");
  };

  // Opening a dialog selects its first button. Start on the safe one, so Enter never deletes.
  const keep = useRef<HTMLButtonElement>(null);
  useEffect(() => {
    if (confirming) keep.current?.focus();
  }, [confirming]);

  // Its own step, so Save and Delete are never on screen together.
  if (confirming)
    return (
      <Dialog key="delete" title={`Delete ${group.name}?`} onClose={onClose}>
        <div className="confirm">
          {inside.length > 0 ? (
            <>
              <p>This deletes the whole group, with {inside.length === 1 ? "its 1 habit" : `all ${inside.length} of its habits`}:</p>
              <ul>{inside.map((h) => <li key={h.id}>{h.name}{h.archived && " (archived)"}</li>)}</ul>
              {logged > 0 && <p>Everything you logged in {inside.length === 1 ? "it" : "them"}, on {logged} {logged === 1 ? "day" : "days"}, goes too.</p>}
            </>
          ) : (
            <p>There are no habits in this group.</p>
          )}
          <p><b>This cannot be undone.</b></p>
          {problem && <p className="problem" role="alert">{problem}</p>}
          <div className="actions">
            <button className="btn red" disabled={busy} onClick={remove}>Delete group</button>
            <button ref={keep} className="btn" disabled={busy} onClick={() => { setProblem(""); setConfirming(false); }}>Keep it</button>
          </div>
        </div>
      </Dialog>
    );

  return (
    <Dialog key="edit" title={isNew ? "New group" : "Edit group"} onClose={onClose}>
      <form onSubmit={(e) => {
        e.preventDefault();
        if (!name.trim()) return setProblem("Give the group a name.");
        void run(saveGroups([{ ...group, name: name.trim(), color }]));
      }}>
        <label>Name<input value={name} maxLength={40} autoFocus onChange={(e) => setName(e.target.value)} /></label>
        <div className="field"><span>Line color</span>
          <ColorPicker value={color} onChange={setColor} />
          {alike && <p className="muted" role="status">This looks a lot like {alike.name}. A different color is easier to tell apart.</p>}
        </div>
        {problem && <p className="problem" role="alert">{problem}</p>}
        <div className="actions">
          <button className="btn green" disabled={busy}>{isNew ? "Add group" : "Save"}</button>
          <button type="button" className="btn" onClick={onClose}>Cancel</button>
        </div>
      </form>
      {!isNew && (
        <div className="danger">
          <button className="link" disabled={busy} onClick={() => { setProblem(""); setConfirming(true); }}>Delete group</button>
        </div>
      )}
    </Dialog>
  );
}
