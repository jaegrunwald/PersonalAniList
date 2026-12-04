import type { DropRate } from "@/lib/stats";

export function DropRateTable({ rows, minSample }: { rows: DropRate[]; minSample: number }) {
  return (
    <table className="w-full text-sm">
      <thead>
        <tr className="text-left text-muted">
          <th className="py-1 font-normal">Group</th>
          <th className="py-1 font-normal">Dropped</th>
          <th className="w-2/5 py-1 font-normal">Drop rate</th>
        </tr>
      </thead>
      <tbody>
        {rows.map((r) => (
          <tr key={r.name} className="border-t border-line">
            <td className="py-1.5">{r.name}</td>
            <td className="py-1.5 tabular-nums text-muted">
              {r.dropped} / {r.decided}
            </td>
            <td className="py-1.5">
              {r.rate == null ? (
                <span className="text-muted">fewer than {minSample} shows</span>
              ) : (
                <div className="flex items-center gap-2">
                  <div className="h-2 flex-1 rounded-full bg-line">
                    <div
                      className="h-2 rounded-full"
                      style={{ width: `${r.rate * 100}%`, background: "var(--viz-pos)" }}
                    />
                  </div>
                  <span className="w-10 text-right tabular-nums">{Math.round(r.rate * 100)}%</span>
                </div>
              )}
            </td>
          </tr>
        ))}
      </tbody>
    </table>
  );
}
