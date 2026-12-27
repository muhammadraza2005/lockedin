"use client";

import Link from "next/link";
import { useState } from "react";
import { toCsv } from "@/lib/csv";
import { createClient } from "@/lib/supabase/client";
import { InstallHelp } from "./install";
import { useStore } from "./store";
import { ThemePicker } from "./theme";

export function SettingsView() {
  const store = useStore();
  const live = store.mode === "live";
  const [confirm, setConfirm] = useState<string | null>(null);
  const [problem, setProblem] = useState("");
  const [busy, setBusy] = useState(false);

  const download = () => {
    // The first character tells Excel the file is UTF-8.
    const url = URL.createObjectURL(new Blob(["\uFEFF" + toCsv(store)], { type: "text/csv" }));
    const link = Object.assign(document.createElement("a"), { href: url, download: `lockedin-${store.today}.csv` });
    link.click();
    setTimeout(() => URL.revokeObjectURL(url), 1000);
  };

  // A full page load, so no data from this account stays in memory.
  const leave = async () => {
    await createClient().auth.signOut({ scope: "local" });
    location.assign("/login");
  };

  const deleteAccount = async () => {
    setBusy(true);
    setProblem("");
    const { error } = await createClient().rpc("delete_my_account");
    if (error) {
      setBusy(false);
      return setProblem("Your account was not deleted. Check your connection and try again.");
    }
    await leave();
  };

  return (
    <div className="settings">
      <header className="head"><h1>Settings</h1></header>
      <section className="card"><h2>Theme</h2><ThemePicker /></section>
      <section className="card"><h2>Put it on your phone</h2><InstallHelp /></section>
      <section className="card">
        <h2>Your data</h2>
        <p className="muted">Every day you logged, as a file for Excel or Google Sheets.</p>
        <button className="btn" onClick={download} disabled={!store.entries.length}>Download CSV</button>
      </section>
      {live && (
        <section className="card">
          <h2>Account</h2>
          <p className="muted">Signed in as {store.email}</p>
          <div className="actions">
            <button className="btn" onClick={leave}>Log out</button>
            <Link className="btn" href="/reset">Change password</Link>
          </div>
          <div className="danger">
            {confirm === null ? <button className="link" onClick={() => setConfirm("")}>Delete my account</button> : (
              <>
                <label>This deletes every habit and every logged day. It cannot be undone. Type DELETE to confirm.
                  <input value={confirm} autoFocus onChange={(e) => setConfirm(e.target.value)} />
                </label>
                <div className="actions">
                  <button className="btn red sm" disabled={confirm !== "DELETE" || busy} onClick={deleteAccount}>Delete for good</button>
                  <button className="btn sm" onClick={() => setConfirm(null)}>Keep my account</button>
                </div>
              </>
            )}
            {problem && <p className="problem" role="alert">{problem}</p>}
          </div>
        </section>
      )}
    </div>
  );
}
