"use client";

import { useState } from "react";
import { cssColor, cssOnColor } from "@/lib/color";
import { buildFromCatalog, CATALOG } from "@/lib/catalog";
import { useStore } from "./store";
import { Dot } from "./ui";

const all = CATALOG.flatMap((g) => g.habits);

/** First visit: pick a starting set. Everything can be changed later. */
export function Onboarding() {
  const { setup } = useStore();
  const [chosen, setChosen] = useState(() => new Set(all.filter((h) => h.suggested).map((h) => h.name)));
  const [saving, setSaving] = useState(false);

  const toggle = (name: string) =>
    setChosen((old) => {
      const next = new Set(old);
      if (!next.delete(name)) next.add(name);
      return next;
    });

  return (
    <div className="setup">
      <header className="head">
        <h1>What do you want to track?</h1>
        <p>Pick what matters now. You can add your own, rename or remove any of these later.</p>
      </header>
      {CATALOG.map((g) => (
        <section key={g.name} className="card group" style={{ "--tone": cssColor(g.color), "--on-tone": cssOnColor(g.color) } as React.CSSProperties}>
          <h2><Dot color={g.color} />{g.name}</h2>
          <div className="chips">
            {g.habits.map((h) => <button key={h.name} aria-pressed={chosen.has(h.name)} onClick={() => toggle(h.name)}>{h.name}</button>)}
          </div>
        </section>
      ))}
      <button className="btn green" disabled={saving || !chosen.size}
        onClick={async () => { setSaving(true); if (!(await setup(buildFromCatalog(chosen)))) setSaving(false); }}>
        {saving ? "Saving" : `Start with ${chosen.size} ${chosen.size === 1 ? "habit" : "habits"}`}
      </button>
    </div>
  );
}
