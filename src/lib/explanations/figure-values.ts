// Every number a question's table or graph names, as "this row, this column, this value", whatever
// field the figure is stored in. It tells an explanation's numbers from ones that are not there, and
// where to light them. Pure; it reads stored figures loosely and skips what it does not know.
import type { StudentQuizQuestion } from "@/types/quiz";

export type FigureValue = {
  /** The row's name (its first cell), or the bar's or point's name. */
  row: string;
  /** The column's heading, or the group's name in a graph's key. */
  column: string | null;
  value: string;
  /** Where it sits in a table: which table, row and column (0 is the first below the heading). */
  cell?: { table: number; row: number; column: number };
  /** Which bar it is: the series as the figure engine names it, and the bar's place in it. */
  bar?: { series: string; index: number };
};

type Figured = Pick<StudentQuizQuestion, "figure_table_data" | "figure_chart_data" | "figure_spec">;

const text = (v: unknown): string =>
  typeof v === "string" ? v : typeof v === "number" ? String(v) : "";
const list = (v: unknown): unknown[] => (Array.isArray(v) ? v : []);
const field = (v: unknown, key: string): unknown =>
  v && typeof v === "object" ? (v as Record<string, unknown>)[key] : undefined;

function ofTable(header: unknown, rows: unknown, table: number): FigureValue[] {
  const heads = list(header).map(text);
  return list(rows).flatMap((r, i) => {
    const cells = list(r).map(text);
    return cells.slice(1).flatMap((value, j) =>
      value.trim()
        ? [
            {
              row: cells[0],
              column: heads[j + 1]?.trim() ? heads[j + 1] : null,
              value,
              cell: { table, row: i, column: j + 1 },
            },
          ]
        : []
    );
  });
}

function ofChart(chart: unknown): FigureValue[] {
  return list(field(chart, "series")).flatMap((s, i) => {
    const column = text(field(s, "label")) || null;
    // the engine draws the nth series as "sn" (figures/engine/from-chart-data.ts)
    const series = `s${i + 1}`;
    return [
      ...list(field(s, "bars")).map((b, index) => ({
        row: text(field(b, "category")),
        v: b,
        bar: { series, index },
      })),
      ...list(field(s, "slices")).map((b) => ({ row: text(field(b, "label")), v: b })),
    ]
      .map(({ v, ...at }): FigureValue => ({ ...at, column, value: text(field(v, "value")) }))
      .concat(
        list(field(s, "points")).map((p) => ({
          row: text(list(p)[0]),
          column,
          value: text(list(p)[1]),
        }))
      )
      .filter((v) => v.value !== "");
  });
}

/** A figure_spec's bars and lines: the categories stand on the frame, the group's name is the
 *  series' own label. */
function ofSpec(spec: unknown, table: number): FigureValue[] {
  const names = new Map(
    list(field(spec, "labels")).map((l) => [text(field(l, "on")), text(field(l, "text"))])
  );
  const categories = list(field(field(spec, "frame"), "categories")).map(text);
  return list(field(spec, "parts")).flatMap((part) => {
    const kind = field(part, "kind");
    if (kind === "table") return ofTable(field(part, "header"), field(part, "rows"), table);
    if (kind !== "series") return [];
    const column = names.get(text(field(part, "id"))) || null;
    return list(field(part, "values")).flatMap((v, i) => {
      const pair = Array.isArray(v);
      // a bar may be stored with its category's place: [1, 40] is the second category
      const at = pair ? (categories.length ? Number(v[0]) : null) : i;
      const row = at === null ? text(field(v, "0")) : (categories[at] ?? "");
      const value = pair ? text(v[1]) : text(v);
      const bar =
        field(part, "seriesKind") === "bar" ? { series: text(field(part, "id")), index: i } : null;
      return row && value ? [{ row, column, value, ...(bar ? { bar } : {}) }] : [];
    });
  });
}

export function figureValues(q: Figured): FigureValue[] {
  if (q.figure_spec !== null && q.figure_spec !== undefined) {
    const specs = Array.isArray(q.figure_spec) ? q.figure_spec : [q.figure_spec];
    let tables = 0;
    return specs.flatMap((s) => {
      const values = ofSpec(s, tables);
      if (values.some((v) => v.cell)) tables++;
      return values;
    });
  }
  if (q.figure_table_data)
    return ofTable(q.figure_table_data.header_row, q.figure_table_data.rows, 0);
  if (q.figure_chart_data) return ofChart(q.figure_chart_data);
  return [];
}

/** Names and numbers compared as a reader would: no case, no spaces, no math marks, one minus. */
export const plainValue = (s: string): string =>
  s
    .replace(/\\\(|\\\)|\$|\\|\{|\}/g, "")
    .replace(/[−–]/g, "-")
    .replace(/(\d),(?=\d{3}\b)/g, "$1")
    .replace(/\s+/g, "")
    .toLowerCase();

/** The place in the figure an explanation's number names, or null when it is not there. */
export function findValue(
  values: readonly FigureValue[],
  want: { row: string; column?: string | null; value: string }
): FigureValue | null {
  const row = plainValue(want.row);
  const column = want.column ? plainValue(want.column) : null;
  const value = plainValue(want.value).replace(/%$/, "");
  return (
    values.find(
      (v) =>
        plainValue(v.row) === row &&
        (column === null || v.column === null || plainValue(v.column) === column) &&
        plainValue(v.value).replace(/%$/, "") === value
    ) ?? null
  );
}
