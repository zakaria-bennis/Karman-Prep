/*
 * A file or a paste of questions, read for the import: what the import would refuse is said here, with its row, before
 * anything is called accepted. A row is counted as he finds it: in a list of questions the second one is row 2, in a
 * CSV it is the row as a spreadsheet counts them. Throws the words to show. Pure.
 */
import type { z } from "zod";
import { csvRows, toBulkRows } from "./csv-parser";
import type { BulkImportRow } from "./bulk-import";

const CHOICES = ["choice_a", "choice_b", "choice_c", "choice_d"] as const;

/** What is wrong with the answers of a multiple choice question; null for nothing. One that is flagged already goes to
 *  the review page, where its answers are filled in. */
export function answersWrong(row: BulkImportRow): string | null {
  if (row.question_format === "numeric_entry") return null;
  if (!/^[A-D]$/i.test(String(row.correct_answer).trim()))
    return `the correct answer "${row.correct_answer}" is not A, B, C or D.`;
  const empty = CHOICES.find((c) => !row[c]?.trim());
  return empty && row.import_status !== "needs_review"
    ? `${empty} is empty. A question with answers A to D needs all four.`
    : null;
}

function fromJson(text: string): BulkImportRow[] {
  let data: unknown;
  try {
    data = JSON.parse(text);
  } catch {
    throw new Error(
      "This JSON is not whole. A quote, a comma or a bracket is missing or in the wrong place."
    );
  }
  if (!Array.isArray(data))
    throw new Error("Put the questions in one list, with [ at the start and ] at the end.");
  return data.map((one: BulkImportRow, i) => ({
    ...one,
    // 2 is as good as "2"
    ...(typeof one?.difficulty === "number" && { difficulty: String(one.difficulty) }),
    row: i + 1,
  }));
}

function fromCsv(text: string): BulkImportRow[] {
  const rows = csvRows(text);
  return toBulkRows(rows.map((l) => l.cells)).map((row, i) => ({ ...row, row: rows[i].row }));
}

export function readQuestions(
  text: string,
  isJson: boolean,
  /** Each row's shape, as the import's action asks for it. */
  shape: z.ZodType,
  /** The page that has no lesson of its own: each row says where it belongs. */
  needsDomain: boolean
): BulkImportRow[] {
  const rows = isJson ? fromJson(text) : fromCsv(text);
  if (rows.length === 0) throw new Error("No rows found");
  for (const row of rows) {
    if (needsDomain && !(typeof row.domain === "string" && row.domain.trim()))
      throw new Error(`Row ${row.row} has no domain. Every row needs one of the 8 SAT domains.`);
    const field = shape.safeParse(row).error?.issues[0]?.path.join(" ");
    const wrong =
      field === undefined ? answersWrong(row) : `${field || "this row"} is missing or not right.`;
    if (wrong) throw new Error(`Row ${row.row}: ${wrong}`);
  }
  return rows;
}
