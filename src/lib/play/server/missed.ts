import "server-only";
import type { SupabaseClient } from "@supabase/supabase-js";
import { createAdminClient } from "@/lib/supabase/server";
import { readAll } from "@/lib/db/read-all";
import {
  QUESTION_ORIGIN,
  sourceOfAnswer,
  type WithQuestionOrigin,
} from "@/lib/assembler/variant-source";

const db = () => createAdminClient() as unknown as SupabaseClient;

/** The student's mistakes still to put right: questions whose latest answer was wrong, newest first. */
export async function missedQuestions(
  clerkId: string
): Promise<{ questionId: string; catalogSkillId: string; sourceId: string; at: string }[]> {
  // every answer, a page at a time (one read stops at 1,000 rows: read-all.ts); unreadable is none
  const data = await readAll<
    {
      question_id: string;
      skill_id: string;
      is_correct: boolean;
      answered_at: string;
    } & WithQuestionOrigin
  >((from, to) =>
    db()
      .from("quiz_run_responses")
      .select(
        `question_id, skill_id, is_correct, answered_at, quiz_runs!inner(student_id), ${QUESTION_ORIGIN}`
      )
      .eq("quiz_runs.student_id", clerkId)
      .order("answered_at", { ascending: false })
      .order("id", { ascending: true })
      .range(from, to)
  ).catch(() => []);
  const latest = new Map<
    string,
    { questionId: string; catalogSkillId: string; sourceId: string; at: string; ok: boolean }
  >();
  for (const r of data)
    if (!latest.has(r.question_id))
      latest.set(r.question_id, {
        questionId: r.question_id,
        catalogSkillId: r.skill_id,
        sourceId: sourceOfAnswer(r),
        at: r.answered_at,
        ok: r.is_correct,
      });
  return [...latest.values()].filter((m) => !m.ok).map(({ ok: _ok, ...m }) => m);
}
