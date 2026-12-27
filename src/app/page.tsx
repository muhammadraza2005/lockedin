import Link from "next/link";
import { LineChart } from "@/components/line-chart";
import { Logo } from "@/components/logo";
import { lastDays, shortDate } from "@/lib/dates";
import { demoData } from "@/lib/demo-data";
import { cumulative, pointsByGroup } from "@/lib/stats";
import { Dot } from "@/components/ui";

// A fixed date keeps this example chart the same on the server and in the browser.
const END = "2026-12-26";

export default function Home() {
  const { entries, habits, groups } = demoData(END);
  const byGroup = pointsByGroup(entries, habits, groups);
  const days = lastDays(END, 45);
  const series = groups.map((g) => ({ id: g.id, name: g.name, color: g.color, values: cumulative(byGroup.get(g.id)!, days, true) }));
  return (
    <>
      <header className="top">
        <Logo href="/" />
        <Link href="/login" className="btn sm">Log in</Link>
      </header>
      <main className="landing">
        <h1>Miss a day. Keep the total.</h1>
        <p>Log your prayers, gym, study and anything else you want to stick to. Your count only goes up, so one bad day never wipes out the good ones.</p>
        <div className="actions">
          <Link href="/signup" className="btn green">Create account</Link>
          <Link href="/demo" className="btn">Try the demo</Link>
        </div>
        <figure className="card">
          <LineChart label="Example of 45 days of habits added up" series={series} labels={["Start", ...days.map(shortDate)]} height={340} />
          <figcaption>
            {series.map((s) => <span key={s.id}><Dot color={s.color} />{s.name}</span>)}
            <small>Example data</small>
          </figcaption>
        </figure>
      </main>
    </>
  );
}
