import "server-only";
/*
 * What the after-hours assistant may know about a question a student sends from their bookmarks: the
 * question, its checked answer and its explanation, but only when this student has answered it and may
 * already read about it. That is the ask bar's own rule (question-ask/ask.ts): graded as it goes, or in a
 * finished test. For anything else there is no answer key, and the assistant only helps them think.
 */
import type { SupabaseClient } from "@supabase/supabase-js";
import type { CatalogDeliverySnapshot } from "@/lib/catalog-practice/delivery-contract";
import { questionBrief } from "@/lib/question-ask/model";
import { untypedAdmin } from "@/lib/school/db";

type Answered = { student_answer: string; is_correct: boolean; answered_at: string };
type RunAnswer = Answered & {
  quiz_runs: {
    completed_at: string | null;
    form: { grading?: string } | null;
    snapshots: CatalogDeliverySnapshot[] | null;
  };
};
type SetAnswer = Answered & {
  catalog_practice_sessions: { snapshots: CatalogDeliverySnapshot[] | null };
};

const ANSWER = "student_answer, is_correct, answered_at";
/** As many of the student's own answers to it as are looked at, newest first. */
const LOOK = 3;

/** The letters are the ones the student's bookmarks show: the question's own order, never shuffled. */
export async function briefOfSent(
  studentClerkId: string,
  questionId: string,
  db: SupabaseClient = untypedAdmin()
): Promise<string | null> {
  try {
    const [runs, sets] = await Promise.all([
      db
        .from("quiz_run_responses")
        .select(
          `${ANSWER}, quiz_runs!inner(student_id, completed_at, form, snapshots:answered_snapshots)`
        )
        .eq("question_id", questionId)
        .eq("quiz_runs.student_id", studentClerkId)
        .order("answered_at", { ascending: false })
        .limit(LOOK),
      db
        .from("catalog_practice_responses")
        .select(
          `${ANSWER}, catalog_practice_sessions!inner(student_id, snapshots:answered_snapshots)`
        )
        .eq("question_id", questionId)
        .eq("catalog_practice_sessions.student_id", studentClerkId)
        .order("answered_at", { ascending: false })
        .limit(LOOK),
    ]);
    const failed = runs.error ?? sets.error;
    if (failed) throw new Error(failed.message);
    const open = ((runs.data ?? []) as unknown as RunAnswer[]).some(
      (a) => a.quiz_runs.form?.grading !== "instant" && !a.quiz_runs.completed_at
    );
    // met before, and asked again in a test still open: the test comes first
    if (open) return null;
    const answers = [
      ...((runs.data ?? []) as unknown as RunAnswer[]).map((a) => ({ ...a, ...a.quiz_runs })),
      ...((sets.data ?? []) as unknown as SetAnswer[]).map((a) => ({
        ...a,
        ...a.catalog_practice_sessions,
      })),
    ].sort((a, b) => b.answered_at.localeCompare(a.answered_at));
    for (const a of answers) {
      const snap = a.snapshots?.find((s) => s.student?.id === questionId);
      if (snap?.answer?.correctAnswer)
        return questionBrief(snap, { answer: a.student_answer, correct: a.is_correct });
    }
  } catch (error) {
    console.error("[chat-assistant] a sent question was not found:", (error as Error).message);
  }
  return null;
}
