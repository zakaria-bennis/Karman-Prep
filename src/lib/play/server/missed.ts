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

type Wrong = {
  question_id: string;
  skill_id: string;
  is_correct: boolean;
  answered_at: string;
} & WithQuestionOrigin;

/** The student's mistakes still to put right: questions whose latest answer was wrong, newest first.
 *  Two short reads whatever the student's history (data audit review, 2026-12-04): their wrong
 *  answers, then their right answers to just those questions; a question answered right after its
 *  last wrong answer is put right. Reading every answer cost a read per 1,000 on a quiz start. A
 *  failed read throws, never an empty list that would read as "nothing to review". */
export async function missedQuestions(
  clerkId: string
): Promise<{ questionId: string; catalogSkillId: string; sourceId: string; at: string }[]> {
  const wrong = await readAll<Wrong>((from, to) =>
    db()
      .from("quiz_run_responses")
      .select(
        `question_id, skill_id, is_correct, answered_at, quiz_runs!inner(student_id), ${QUESTION_ORIGIN}`
      )
      .eq("quiz_runs.student_id", clerkId)
      .eq("is_correct", false)
      .order("answered_at", { ascending: false })
      .order("id", { ascending: true })
      .range(from, to)
  );
  // each question's latest wrong answer, newest first
  const latest = new Map<
    string,
    { questionId: string; catalogSkillId: string; sourceId: string; at: string }
  >();
  for (const r of wrong)
    if (!r.is_correct && !latest.has(r.question_id))
      latest.set(r.question_id, {
        questionId: r.question_id,
        catalogSkillId: r.skill_id,
        sourceId: sourceOfAnswer(r),
        at: r.answered_at,
      });
  if (!latest.size) return [];
  // each of those questions' latest right answer, in chunks a URL can hold, side by side
  const ids = [...latest.keys()];
  const parts: string[][] = [];
  for (let i = 0; i < ids.length; i += 100) parts.push(ids.slice(i, i + 100));
  const right = (
    await Promise.all(
      parts.map((part) =>
        readAll<{ question_id: string; is_correct: boolean; answered_at: string }>((from, to) =>
          db()
            .from("quiz_run_responses")
            .select("question_id, is_correct, answered_at, quiz_runs!inner(student_id)")
            .eq("quiz_runs.student_id", clerkId)
            .eq("is_correct", true)
            .in("question_id", part)
            .order("id", { ascending: true })
            .range(from, to)
        )
      )
    )
  ).flat();
  const putRight = new Map<string, string>();
  for (const r of right)
    if (
      r.is_correct &&
      latest.has(r.question_id) &&
      r.answered_at > (putRight.get(r.question_id) ?? "")
    )
      putRight.set(r.question_id, r.answered_at);
  return [...latest.values()].filter((m) => (putRight.get(m.questionId) ?? "") <= m.at);
}
