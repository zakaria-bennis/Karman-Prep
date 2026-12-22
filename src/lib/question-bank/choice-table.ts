import type { QuestionTableData } from "@/types/question-table";

/** Reject malformed or oversized tables before they reach the quiz renderer. */
export function isValidChoiceTableData(value: unknown): value is QuestionTableData {
  if (!value || typeof value !== "object" || Array.isArray(value)) return false;
  const table = value as Record<string, unknown>;
  if (!Array.isArray(table.rows) || table.rows.length < 1 || table.rows.length > 30) return false;
  const first = table.rows[0];
  if (!Array.isArray(first) || first.length < 1 || first.length > 8) return false;
  const width = first.length;
  const validText = (cell: unknown) =>
    typeof cell === "string" && cell.trim().length > 0 && cell.length <= 1000;
  if (
    !table.rows.every((row) => Array.isArray(row) && row.length === width && row.every(validText))
  )
    return false;
  if (table.header_row != null) {
    // Printed two-way tables often leave the top-left corner blank, so only
    // header_row[0] may be "" — and only when a later header cell has text.
    const header = table.header_row;
    if (
      !Array.isArray(header) ||
      header.length !== width ||
      !header.every((cell, i) => validText(cell) || (i === 0 && cell === "" && width > 1))
    )
      return false;
  }
  if (table.caption != null && !validText(table.caption)) return false;
  if (table.footer_note != null && !validText(table.footer_note)) return false;
  return true;
}

/** Text announced with the answer control; the HTML table remains navigable. */
export function describeChoiceTable(table: QuestionTableData): string {
  const headers = table.header_row ?? [];
  const rows = table.rows.map((row) =>
    row.map((cell, index) => (headers[index] ? `${headers[index]} ${cell}` : cell)).join(", ")
  );
  return [table.caption, ...rows, table.footer_note].filter(Boolean).join("; ");
}

/**
 * An answer table stored on its side ("x | −1 | 0 | 1" over "y | 11 | 3 | −3") stood upright, as
 * the real test prints it: one column per variable, one row per value (founder, 2026-12-20).
 * Display only; any other table is returned as it is.
 */
export function uprightChoiceTable(table: QuestionTableData): QuestionTableData {
  const header = table.header_row;
  const label = (cell: string | undefined) =>
    !!cell && cell.trim().length <= 12 && !/^[\s\d.,−–\-+/%$]+$/.test(cell);
  // stored as label rows: "x | −1 | 0 | 1" over "y | 11 | 3 | −3", with or without a heading row
  const lines = header ? [header, ...table.rows] : table.rows;
  if (
    lines.length < 2 ||
    lines.length > 3 ||
    lines[0].length < 3 ||
    !lines.every((row) => label(row[0]))
  )
    return table;
  return {
    ...table,
    header_row: lines.map((row) => row[0]),
    rows: lines[0].slice(1).map((_, j) => lines.map((row) => row[j + 1])),
  };
}
