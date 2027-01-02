import "server-only";
/*
 * What the after-hours assistant may know about a question a student sends from their bookmarks: the
 * question, its checked answer and its explanation, but only when this student has answered it and may
 * already read about it. That is the ask bar's own rule (question-ask/ask.ts): graded as it goes, or in a
 * finished test. For anything else there is no answer key, and the assistant only helps them think.
 */
import type { SupabaseClient } from "@supabase/supabase-js";
import type { CatalogDeliverySnapshot } from "@/lib/catalog-practice/delivery-contract";
import { readAllWords } from "@/lib/assembler/run-questions";
import { questionsOfRow } from "@/lib/portal/mistakes";
import { seedOf } from "@/lib/play/server/shuffle-seed";
import { questionBrief } from "@/lib/question-ask/model";
import { shuffleQuestion } from "@/lib/quiz/shuffle";
import { tidyMathText } from "@/lib/quiz/tidy-math";
import { untypedAdmin } from "@/lib/school/db";

type Answered = { student_answer: string; is_correct: boolean; answered_at: string };
type RunAnswer = Answered & {
  quiz_runs: {
    completed_at: string | null;
    form: { grading?: string } | null;
    started_at: string;
    snapshots: unknown;
    cards?: unknown;
  };
};
type SetAnswer = Answered & {
  catalog_practice_sessions: { snapshots: CatalogDeliverySnapshot[] | null };
};

const ANSWER = "student_answer, is_correct, answered_at";
/** As many of the student's own answers to it as are looked at, newest first. */
const LOOK = 3;

/** The student's shuffle, when the message shows its choices in that order (as their Mistake Log does); a message
 *  with the question's own order has none. So "B" is the same choice for the assistant as in the chat. */
function shuffleOf(studentClerkId: string, snap: CatalogDeliverySnapshot, sent: readonly string[]) {
  const seed = seedOf(studentClerkId);
  const shown = shuffleQuestion(snap.student, seed).question.answer_choices ?? [];
  return shown.length === sent.length &&
    shown.every((c, i) => tidyMathText(c.choice_text) === sent[i])
    ? seed
    : undefined;
}

/** `sent`: the choices as the message shows them, A first. */
export async function briefOfSent(
  studentClerkId: string,
  questionId: string,
  sent: readonly string[],
  db: SupabaseClient = untypedAdmin()
): Promise<string | null> {
  try {
    const [runs, sets] = await Promise.all([
      db
        .from("quiz_run_responses")
        .select(
          `${ANSWER}, quiz_runs!inner(completed_at, form, started_at, snapshots:answered_snapshots, cards:answered_cards)`
        )
        .eq("question_id", questionId)
        .eq("student_id", studentClerkId)
        .order("answered_at", { ascending: false })
        .limit(LOOK),
      db
        .from("catalog_practice_responses")
        .select(`${ANSWER}, catalog_practice_sessions!inner(snapshots:answered_snapshots)`)
        .eq("question_id", questionId)
        .eq("student_id", studentClerkId)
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
    const given = ((runs.data ?? []) as unknown as RunAnswer[]).map((a) => {
      const row = questionsOfRow({ ...a, ...a.quiz_runs });
      return {
        ...row,
        snapshots: row.snapshots.filter((x) =>
          [(x as { q?: string }).q, (x as { student?: { id?: string } }).student?.id].includes(
            questionId
          )
        ),
      };
    });
    const answers = [
      ...(await readAllWords(db, given)),
      ...((sets.data ?? []) as unknown as SetAnswer[]).map((a) => ({
        ...a,
        ...a.catalog_practice_sessions,
      })),
    ].sort((a, b) => b.answered_at.localeCompare(a.answered_at));
    for (const a of answers) {
      const snap = a.snapshots?.find((s) => s.student?.id === questionId);
      if (snap?.answer?.correctAnswer)
        return questionBrief(
          snap,
          { answer: a.student_answer, correct: a.is_correct },
          shuffleOf(studentClerkId, snap, sent)
        );
    }
  } catch (error) {
    console.error("[chat-assistant] a sent question was not found:", (error as Error).message);
  }
  return null;
}
