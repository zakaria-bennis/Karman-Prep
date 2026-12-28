// The predicted score of each student in a tutor's list: the one rule of the student's own Progress page
// (src/lib/portal/predicted.ts), read for many students at once. Nothing is decided here.
import "server-only";
import type { SupabaseClient } from "@supabase/supabase-js";
import type { ExamResult } from "@/lib/exams/result";
import { SCORED_KINDS, predictionOf, scoredExams, type ScoreRows } from "@/lib/portal/predicted";
import { allPages } from "./paged";

type Run = ScoreRows["runs"][number] & { student_id: string };
type Diagnostic = ScoreRows["diagnostics"][number] & { user_id: string };
/** A finished full-length exam, as the list reads it. */
export type FinishedSitting = {
  id: string;
  student_id: string;
  form: number;
  completed_at: string;
  result: ExamResult | null;
};

/** The older scored tests and the diagnostics, from any time: a prediction has no last date. */
export async function olderScores(d: SupabaseClient, clerkIds: string[], userIds: string[]) {
  const [runs, diagnostics] = await Promise.all([
    allPages<Run>((from, to) =>
      d
        .from("quiz_runs")
        .select(
          "student_id, kind, completed_at, total:result->total, right:result->right, predicted:result->predicted"
        )
        .in("student_id", clerkIds)
        .in("kind", SCORED_KINDS)
        .not("completed_at", "is", null)
        .order("id")
        .range(from, to)
    ),
    allPages<Diagnostic>((from, to) =>
      d
        .from("diagnostic_results")
        .select("user_id, taken_at, score_range_low, score_range_high")
        .in("user_id", userIds)
        .order("id")
        .range(from, to)
    ),
  ]);
  return { runs, diagnostics };
}

/** Each student's predicted score by their sign-in id; null until two exams count. */
export function predictionsOf(
  people: readonly { id: string; clerk_id: string }[],
  rows: { runs: readonly Run[]; diagnostics: readonly Diagnostic[] },
  sittings: readonly FinishedSitting[],
  nowMs: number
): Map<string, number | null> {
  const runs = Map.groupBy(rows.runs, (r) => r.student_id);
  const diagnostics = Map.groupBy(rows.diagnostics, (r) => r.user_id);
  const exams = Map.groupBy(sittings, (r) => r.student_id);
  return new Map(
    people.map((p) => {
      const scored = scoredExams(
        {
          runs: runs.get(p.clerk_id) ?? [],
          sittings: exams.get(p.clerk_id) ?? [],
          diagnostics: diagnostics.get(p.id) ?? [],
        },
        undefined,
        "tutor-list"
      );
      return [p.clerk_id, predictionOf(scored, nowMs).now];
    })
  );
}
