/** The reasons a student can tap when reporting a problem with a question (the quiz's More menu).
 *  One tap names the problem; a note is optional (founder, 2026-11-08). The report is saved as
 *  "<reason>: <note>". Pure, safe on the client. */
export const REPORT_REASONS = [
  "The answer key looks wrong",
  "Typo or wording",
  "Figure or graph problem",
  "The explanation is unclear",
  "Something else",
] as const;

export type ReportReason = (typeof REPORT_REASONS)[number];

/** The reason a saved report starts with, or null for a note on its own. */
export function reasonOf(note: string): ReportReason | null {
  return REPORT_REASONS.find((r) => note === r || note.startsWith(`${r}: `)) ?? null;
}
