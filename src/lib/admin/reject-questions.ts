import "server-only";
/*
 * Takes questions out of the bank. One nobody has answered goes to Rejected, with a copy that can be put back. One
 * that students have answered cannot be deleted: their answers point at it, and the database refuses. It is
 * archived instead, so no student gets it again and every past quiz still shows it. One in a practice exam stays:
 * an exam with a missing question does not start (src/lib/exams/questions.ts unservableIds).
 */
import { softRejectQuestion } from "@/lib/supabase/queries/quiz/rejected";
import { adb } from "./portal/db";

/** The database's own code for "something still points at this row". */
const POINTED_AT = "23503";

export interface TakenOut {
  /** Out of the bank now, whether this press took them out or they were gone already. */
  done: string[];
  binned: number;
  archived: number;
  /** What happened, in words for the screen. */
  say: string;
}

const pointedAt = (err: unknown) => (err as { code?: unknown } | null)?.code === POINTED_AT;

async function archive(id: string): Promise<void> {
  const { error } = await adb()
    .from("quiz_questions")
    .update({ archived_at: new Date().toISOString() })
    .eq("id", id)
    .is("archived_at", null);
  if (error) throw error;
}

export async function rejectQuestions(
  raw: readonly string[],
  by: { clerkId: string; reason?: string }
): Promise<TakenOut> {
  const ids = [...new Set(raw)];
  const exam = await adb().from("exam_form_items").select("question_id").in("question_id", ids);
  // not read is not the same as in no exam: nothing is taken out on a guess
  if (exam.error) throw exam.error;
  const inExam = new Set((exam.data ?? []).map((r) => String(r.question_id)));
  const done: string[] = [];
  let binned = 0;
  let archived = 0;
  await Promise.all(
    ids.map(async (id) => {
      if (inExam.has(id)) return;
      try {
        const r = await softRejectQuestion(id, { rejectedByUserId: by.clerkId, reason: by.reason });
        if (r.rejected) binned++;
        done.push(id);
      } catch (err) {
        try {
          if (!pointedAt(err)) throw err;
          await archive(id);
          archived++;
          done.push(id);
        } catch (why) {
          console.error("[admin] could not reject", id, (why as { message?: string })?.message);
        }
      }
    })
  );
  return { done, binned, archived, say: words(ids.length, done.length, archived, inExam.size) };
}

/** `done` counts the archived ones too. */
function words(asked: number, done: number, archived: number, exam: number): string {
  if (asked === 1) {
    if (exam) return "It stays. It is in a practice exam, and the exam can’t start without it.";
    if (!done) return "That did not go through. Try again.";
    return archived
      ? "Archived. Students have answered it, so it can’t be deleted, but no student gets it again."
      : "Rejected. You can put it back from Rejected.";
  }
  const binned = done - archived;
  const failed = asked - done - exam;
  return [
    binned && `${binned} rejected. You can put ${binned === 1 ? "it" : "them"} back from Rejected.`,
    archived &&
      `${archived} archived, because students have answered ${archived === 1 ? "it" : "them"}.`,
    exam && `${exam} ${exam === 1 ? "stays: it is" : "stay: they are"} in a practice exam.`,
    failed && `${failed} did not go through. Try again.`,
  ]
    .filter(Boolean)
    .join(" ");
}

/** An archived question back in the bank. Students can get it again if it was accepted. */
export async function bringBackQuestion(id: string): Promise<void> {
  const { error } = await adb().from("quiz_questions").update({ archived_at: null }).eq("id", id);
  if (error) throw error;
}
