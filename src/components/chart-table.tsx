import { formatNumber } from "@/lib/stats";

/** The same numbers as the chart, as text. Newest first. */
export function ChartTable({ first, columns, rows }: { first: string; columns: string[]; rows: { label: string; values: number[] }[] }) {
  return (
    <details className="table">
      <summary>Show as a table</summary>
      <div>
        <table>
          <thead>
            <tr>
              <th scope="col">{first}</th>
              {columns.map((c, i) => <th scope="col" key={i}>{c}</th>)}
            </tr>
          </thead>
          <tbody>
            {[...rows].reverse().map((r, i) => (
              <tr key={i}>
                <th scope="row">{r.label}</th>
                {r.values.map((v, n) => <td key={n}>{formatNumber(v)}</td>)}
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </details>
  );
}
