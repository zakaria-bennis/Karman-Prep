/*
 * Server only. The answers that came while a section was being graded (2027-01-01). A round open on two devices is
 * handed in on one, and the other's last answer is kept, and said to be, after the hand-in has read the kept ones.
 * From the moment a question has its graded answer none is kept for it any more (save_run_picks, migration
 * 20270101050000), so one more read after that finds them all.
 */
import "server-only";
import type { SupabaseClient } from "@supabase/supabase-js";
import { createAdminClient } from "@/lib/supabase/server";
import { answersToGrade, loadPicks, type Picks } from "./run-picks";
import { insertResponses, updateRun } from "./run-store";
import type { RunRecord, RunResponse } from "./run-types";

type Graded = {
  sent: Parameters<typeof answersToGrade>[1];
  /** The kept answers it was graded with. */
  kept: Picks;
  rows: readonly RunResponse[];
  /** A mistake set's questions left blank: no row was written for them. */
  blank: readonly string[];
};

/** Grades what came since, and gives the run back: a mistake no longer blank is off its list. */
export async function gradeLate(
  run: RunRecord,
  { sent, kept, rows, blank }: Graded,
  rowOf: (questionId: string, answer: string) => RunResponse
): Promise<RunRecord> {
  // laid over those read before: a read that fails says nothing, and takes no answer away
  const now = { ...kept, ...(await loadPicks(run.id)) };
  const ids = [...rows.map((r) => r.questionId), ...blank];
  const answers = answersToGrade(ids, sent, now);

  const changed = rows.filter((r) => answers[r.questionId] !== r.studentAnswer);
  const db = () => createAdminClient() as unknown as SupabaseClient;
  const wrote = await Promise.all(
    changed.map((was) => {
      const { studentAnswer, isCorrect } = rowOf(was.questionId, answers[was.questionId]);
      return (
        db()
          .from("quiz_run_responses")
          .update({ student_answer: studentAnswer, is_correct: isCorrect })
          .eq("run_id", run.id)
          .eq("question_id", was.questionId)
          // never over the answer of another hand-in, which took this one's place
          .eq("student_answer", was.studentAnswer)
      );
    })
  );
  if (wrote.some((w) => w.error)) throw new Error("Answer could not be saved");

  const filled = blank.filter((id) => answers[id]);
  if (!filled.length) return run;
  await insertResponses(
    run.id,
    filled.map((id) => rowOf(id, answers[id]))
  );
  const form = { ...run.form, blank: blank.filter((id) => !filled.includes(id)) };
  await updateRun(run.id, run.studentId, { form });
  return { ...run, form };
}
