/*
 * Mastery estimates per catalog skill from the student's run answers, for the Daily 10's
 * weak-skills-first pick. Split out of runs.ts.
 */
import { loadStoredLevels } from "@/lib/levels/server";
import type { LevelState } from "@/lib/levels/rules";
import { estimateSkill } from "@/lib/student/mastery";
import { creditOf } from "@/lib/subskills/map";
import { subSkillsOfSkill } from "@/lib/subskills/taxonomy";
import type { QuizDifficultyLevel } from "@/types/quiz";
import { answeredInRuns } from "./run-store";
import { QUESTION_ORIGIN, sourceOfAnswer, type WithQuestionOrigin } from "./variant-source";

/** Mastery estimates per skill from the student's run answers (for weak skills first). */
export async function masteryBySkill(
  clerkId: string,
  now: Date,
  /** The skills' states, when the caller has them (with the answer-read ones: answer-states.ts). */
  known?: ReadonlyMap<string, LevelState>,
  /** The answered-before list, when the caller reads it anyway (it is read once a Daily 10 start). */
  heard?: Promise<Map<string, string>>
): Promise<Map<string, number>> {
  const levels = known ?? (await loadStoredLevels(clerkId));
  const out = new Map<string, number>();
  const history = await (heard ?? answeredInRuns(clerkId));
  if (!history.size) return out;
  // Observations come from saved run answers, with difficulty, newest first. A variant counts for
  // its real question's catalog skill; its origin comes on this read (variant-source.ts).
  const { createAdminClient } = await import("@/lib/supabase/server");
  const { data } = await createAdminClient()
    .from("quiz_run_responses" as never)
    .select(
      `question_id, skill_id, difficulty, is_correct, answered_at, run_id, quiz_runs!inner(student_id), ${QUESTION_ORIGIN}`
    )
    .eq("quiz_runs.student_id", clerkId)
    .order("answered_at", { ascending: false })
    .limit(800);
  const bySkill = new Map<string, { correct: boolean; difficulty: number; ageDays: number }[]>();
  for (const row of (data ?? []) as ({
    question_id: string;
    skill_id: string;
    difficulty: number;
    is_correct: boolean;
    answered_at: string;
  } & WithQuestionOrigin)[]) {
    const skillId = creditOf(row.question_id, sourceOfAnswer(row), row.skill_id).skillId;
    const list = bySkill.get(skillId) ?? [];
    list.push({
      correct: row.is_correct,
      difficulty: row.difficulty,
      ageDays: (now.getTime() - Date.parse(row.answered_at)) / 86_400_000,
    });
    bySkill.set(skillId, list);
  }
  for (const [skillId, obs] of bySkill) {
    if (!subSkillsOfSkill(skillId).some((s) => levels.has(s.id)) && !levels.has(skillId)) continue;
    out.set(
      skillId,
      estimateSkill(obs.map((o) => ({ ...o, difficulty: o.difficulty as QuizDifficultyLevel })))
        .mastery
    );
  }
  return out;
}
