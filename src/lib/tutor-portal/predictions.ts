// The predicted score of each student in a tutor's list: the one rule of the student's own Progress page
// (src/lib/portal/predicted.ts), read for many students at once. Nothing is decided here.
import "server-only";
import type { ExamResult } from "@/lib/exams/result";
import type { OlderTest } from "@/lib/portal/exam-scores";
import { predictionOf, scoredExams } from "@/lib/portal/predicted";

/** A finished full-length exam, as the list reads it. */
export type FinishedSitting = {
  id: string;
  student_id: string;
  form: number;
  completed_at: string;
  result: ExamResult | null;
};

/** Each student's predicted score by their sign-in id; null until two exams count. */
export function predictionsOf(
  people: readonly { clerk_id: string }[],
  older: readonly OlderTest[],
  sittings: readonly FinishedSitting[],
  nowMs: number
): Map<string, number | null> {
  const runs = Map.groupBy(older, (r) => r.student_id);
  const exams = Map.groupBy(sittings, (r) => r.student_id);
  return new Map(
    people.map((p) => {
      const scored = scoredExams(
        {
          runs: runs.get(p.clerk_id) ?? [],
          sittings: exams.get(p.clerk_id) ?? [],
        },
        undefined,
        "tutor-list"
      );
      return [p.clerk_id, predictionOf(scored, nowMs).now];
    })
  );
}
