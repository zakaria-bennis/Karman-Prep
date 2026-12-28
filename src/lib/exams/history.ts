/*
 * Server only. What a student's other exams say to the one that is ending: every exam that counts in the
 * predicted score, by the same reading as Progress (src/lib/portal/predicted.ts), and the last full-length
 * exam finished before this one, for the improvement and the coins.
 */
import { scoredExams, type ScoredExam } from "@/lib/portal/predicted";
import { otherScoredExams, sittingsOf, type SittingRecord } from "./store";

export type ExamHistory = {
  /** Every other exam that gave a score, of any kind, in no order. */
  others: ScoredExam[];
  /** The full-length exam finished last before this one ended. */
  last: { at: string; total: number } | null;
};

export async function examHistory(
  sitting: SittingRecord,
  userId: string | null,
  ended: Date
): Promise<ExamHistory> {
  const [sittings, { runs, diagnostics }] = await Promise.all([
    sittingsOf(sitting.studentId),
    otherScoredExams(sitting.studentId, userId),
  ]);
  const others = scoredExams(
    {
      runs: runs.map((r) => ({
        kind: r.kind,
        completed_at: r.completed_at,
        total: null,
        right: null,
        predicted: r.result?.predicted ?? null,
      })),
      sittings: sittings.flatMap((s) =>
        s.id !== sitting.id && s.completedAt
          ? [{ id: s.id, completed_at: s.completedAt, form: s.form, result: s.result }]
          : []
      ),
      diagnostics,
    },
    undefined,
    "exam-history"
  );
  // only the full-length exams carry their form
  const [last] = others
    .filter((e) => e.form !== undefined && Date.parse(e.at) < ended.getTime())
    .sort((a, b) => Date.parse(b.at) - Date.parse(a.at));
  return { others, last: last ? { at: last.at, total: last.total } : null };
}
