"use client";
/*
 * A table of the class report: who or what first, then its numbers. From a tablet up a press on a heading
 * puts the rows in its order, the most first for a number; what is on the screen is what is printed.
 */
import { useState } from "react";
import r from "./report.module.css";

export interface ReportColumn {
  label: string;
  /** Numbers and dates stand at the right, under their heading. */
  number?: boolean;
}

export interface ReportRow {
  id: string;
  cells: {
    text: string;
    /** What the column is ordered by; nothing to show is last either way. */
    by: string | number | null;
    /** True as it is, and of no use on a wide sheet: none of nothing. */
    bare?: boolean;
  }[];
}

/** The rows in the order of one column. Pure. */
export function ordered(rows: readonly ReportRow[], at: number, down: boolean): ReportRow[] {
  return [...rows].sort((a, b) => {
    const [x, y] = [a.cells[at].by, b.cells[at].by];
    if (x === null || y === null) return x === y ? 0 : x === null ? 1 : -1;
    const more =
      typeof x === "string" ? x.localeCompare(String(y)) : Number(x) - Number(y as number);
    return down ? -more : more;
  });
}

export function ReportTable({
  columns,
  rows,
}: {
  columns: readonly ReportColumn[];
  rows: readonly ReportRow[];
}) {
  const [sort, setSort] = useState<{ at: number; down: boolean } | null>(null);
  const shown = sort ? ordered(rows, sort.at, sort.down) : rows;
  return (
    <div className={r.scroll}>
      <table className={r.table}>
        <thead>
          <tr>
            {columns.map((c, at) => {
              const on = sort?.at === at;
              return (
                <th
                  key={c.label}
                  scope="col"
                  data-number={c.number || undefined}
                  aria-sort={on ? (sort.down ? "descending" : "ascending") : undefined}
                >
                  <button
                    type="button"
                    className={r.sort}
                    onClick={() =>
                      setSort(on ? { at, down: !sort.down } : { at, down: !!c.number })
                    }
                  >
                    {c.label}
                    <svg viewBox="0 0 24 24" aria-hidden="true">
                      <path d="M6.500 9.500L12 15l5.500-5.500" />
                    </svg>
                  </button>
                  {/* a browser does not repeat a button at the top of the next sheet of paper */}
                  <span className={r.printed}>{c.label}</span>
                </th>
              );
            })}
          </tr>
        </thead>
        <tbody>
          {shown.map((row) => (
            <tr key={row.id}>
              {row.cells.map((c, at) =>
                at === 0 ? (
                  <th key={at} scope="row">
                    {c.text}
                  </th>
                ) : (
                  <td key={at} data-number={columns[at].number || undefined}>
                    {c.bare ? <span className={r.bare}>{c.text}</span> : c.text}
                  </td>
                )
              )}
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}
