import "server-only";
/*
 * The full-length exams of many students at once, scored by the one rule of the student's own Progress page
 * (predicted.ts), for the pages and emails about them: the admin's people, classes and claims, and the
 * Sunday email. These once read the 22-question level check as the student's exams and never read an exam,
 * so an admin saw "First exam" and a predicted score for someone who had taken none.
 */
import type { SupabaseClient } from "@supabase/supabase-js";
import { readAll, readByIds } from "@/lib/db/read-all";
import type { ExamResult } from "@/lib/exams/result";
import { OLDER_TEST, scoredExams, type ScoreRows, type ScoredExam } from "./predicted";

/** An older full test's run, with whose it is. */
export type OlderTest = ScoreRows["runs"][number] & { student_id: string };
type Sitting = {
  id: string;
  student_id: string;
  form: number;
  completed_at: string;
  result: ExamResult | null;
};

/** The older full tests of these students, from any time: a prediction has no last date. */
export const olderTests = (db: SupabaseClient, clerkIds: readonly string[]) =>
  readByIds(clerkIds, (part) =>
    readAll<OlderTest>(
      (from, to) =>
        db
          .from("quiz_runs")
          .select("student_id, kind, completed_at, predicted:result->predicted")
          .in("student_id", part)
          .eq("kind", OLDER_TEST)
          .not("completed_at", "is", null)
          .order("id", { ascending: true })
          .range(from, to) as unknown as PromiseLike<{
          data: OlderTest[] | null;
          error: { message: string } | null;
        }>
    )
  );

/** Every scored exam by the student's sign-in id; everyone asked for gets a list. */
export async function loadScoredExams(
  db: SupabaseClient,
  clerkIds: readonly string[],
  where: string
): Promise<Map<string, ScoredExam[]>> {
  if (!clerkIds.length) return new Map();
  const [runs, sittings] = await Promise.all([
    olderTests(db, clerkIds),
    readByIds(clerkIds, (part) =>
      readAll<Sitting>((from, to) =>
        db
          .from("exam_sittings")
          .select("id, student_id, form, completed_at, result")
          .in("student_id", part)
          .not("completed_at", "is", null)
          .order("id", { ascending: true })
          .range(from, to)
      )
    ),
  ]);
  const runsOf = Map.groupBy(runs, (r) => r.student_id);
  const sittingsOf = Map.groupBy(sittings, (r) => r.student_id);
  return new Map(
    clerkIds.map((id) => [
      id,
      scoredExams(
        { runs: runsOf.get(id) ?? [], sittings: sittingsOf.get(id) ?? [] },
        undefined,
        where
      ),
    ])
  );
}
