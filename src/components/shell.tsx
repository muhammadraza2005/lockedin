"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { CalendarCheck, ChartLine, ListChecks, Settings } from "lucide-react";
import { StoreProvider } from "./store";
import { Logo } from "./logo";

const TABS = [
  { path: "", label: "Today", icon: CalendarCheck },
  { path: "/progress", label: "Progress", icon: ChartLine },
  { path: "/habits", label: "Habits", icon: ListChecks },
  { path: "/settings", label: "Settings", icon: Settings },
];

/** The frame around every signed-in screen: pills on top on a laptop, a tab bar on a phone. */
export function Shell({ mode, email, children }: { mode: "live" | "demo"; email: string | null; children: React.ReactNode }) {
  const base = mode === "demo" ? "/demo" : "/app";
  const path = usePathname().slice(base.length);
  const current = path.startsWith("/habit/") ? "/progress" : path;
  return (
    <>
      <a className="skip" href="#main">Skip to content</a>
      <header className="top">
        <Logo href={mode === "demo" ? "/" : base} />
        <nav className="tabs" aria-label="Main">
          {TABS.map(({ path: to, label, icon: Icon }) => (
            <Link key={to} href={base + to} aria-current={current === to ? "page" : undefined}>
              <Icon size={20} aria-hidden />
              {label}
            </Link>
          ))}
        </nav>
        {mode === "demo" && <Link href="/signup" className="btn green sm demo-cta">Create account</Link>}
      </header>
      {mode === "demo" && <p className="demo-note">This is a demo with made-up data. Tap anything, nothing is saved.</p>}
      <main className="page" id="main" tabIndex={-1}>
        <StoreProvider mode={mode} email={email}>{children}</StoreProvider>
      </main>
    </>
  );
}
