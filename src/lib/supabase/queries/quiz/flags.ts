// ============================================================
// Student-side question flagging — used by the in-quiz
// "flag this question" button. The founder reads and settles them in
// /admin/bank/reports.
// Carved out of the old quiz.ts catch-all (audit M1).
// ============================================================

import { createAdminClient } from "@/lib/supabase/server";

export async function flagQuestion(input: {
  question_id: string;
  student_id: string;
  node_id: string;
  flag_note: string | null;
}): Promise<string | null> {
  const supabase = createAdminClient();
  const { data, error } = await supabase.from("flagged_questions").insert(input).select("id");
  if (error) throw error;
  return (data as { id: string }[] | null)?.[0]?.id ?? null;
}

/** A student's own open flags on a question are taken back (a problem report is not a flag). */
export async function removeFlag(studentId: string, questionId: string): Promise<void> {
  const { error } = await createAdminClient()
    .from("flagged_questions")
    .delete()
    .eq("student_id", studentId)
    .eq("question_id", questionId)
    .eq("resolved", false)
    .neq("node_id", "problem-report");
  if (error) throw error;
}
