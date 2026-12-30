/*
 * Regrades the Reinforce points of finished exams with the current method (src/lib/exams/reinforce.ts),
 * from each sitting's saved answers. Nothing else in a result changes: not the score, the coins or the
 * pacing. Prints before and after; writes only with --write.
 *
 *   npx tsx --env-file=.env.local scripts/exams/regrade-reinforce.ts            (read only)
 *   npx tsx --env-file=.env.local scripts/exams/regrade-reinforce.ts --write
 *
 * Prints sitting ids, skill names and points only.
 */
import type { SupabaseClient } from "@supabase/supabase-js";
import { gradeAgainst } from "@/lib/assembler/run-view";
import { MODULE_ORDER, moduleOf } from "@/lib/exams/plan";
import { scoredAs } from "@/lib/exams/learning-hold";
import { loadExamQuestions } from "@/lib/exams/questions";
import { reinforceSkills, type ReinforceSkill, type ScoredAnswer } from "@/lib/exams/reinforce";
import type { ExamResult } from "@/lib/exams/result";
import { readResponses, sittingById, skill72Tags } from "@/lib/exams/store";
import { createAdminClient } from "@/lib/supabase/server";

const write = process.argv.includes("--write");
const db = createAdminClient() as unknown as SupabaseClient;
const top = (list: readonly ReinforceSkill[]) =>
  list
    .slice(0, 6)
    .map((s) => `${s.name} ${s.points} (${s.missed} of ${s.total} missed)`)
    .join("; ");

async function main() {
  const { data, error } = await db
    .from("exam_sittings")
    .select("id, completed_at, result")
    .not("completed_at", "is", null)
    .order("completed_at", { ascending: true });
  if (error) throw new Error(error.message);
  for (const row of (data ?? []) as { id: string; result: ExamResult | null }[]) {
    const sitting = await sittingById(row.id);
    if (!sitting || !row.result) continue;
    const modules = MODULE_ORDER.map((key) => moduleOf(sitting.plan, key));
    const ids = modules.flatMap((m) => m.questionIds);
    const [questions, responses, tags] = await Promise.all([
      loadExamQuestions(ids),
      readResponses(row.id),
      skill72Tags(ids),
    ]);
    const byId = new Map(responses.map((r) => [r.question_id, r]));
    // the same answers the result was built from (service.ts gradedAnswers)
    const answers: ScoredAnswer[] = [];
    for (const part of modules) {
      for (const id of part.questionIds) {
        const q = questions.get(id);
        const saved = byId.get(id);
        if (!q) continue;
        answers.push({
          section: q.engine.section,
          item: scoredAs(sitting.form, q.engine),
          correct:
            saved?.is_correct ?? (saved?.answer ? gradeAgainst(saved.answer, q.snapshot) : false),
          trial: part.trialIds.includes(id),
          skill72: tags.get(id) ?? null,
        });
      }
    }
    const reinforce = reinforceSkills(answers, {
      reading: row.result.reading.score,
      math: row.result.math.score,
    });
    const sum = (section: "m-" | "rw-") =>
      reinforce.filter((s) => s.skillId.startsWith(section)).reduce((n, s) => n + s.points, 0);
    console.log(
      `\n${row.id}  Math ${row.result.math.score}, Reading and Writing ${row.result.reading.score}`
    );
    console.log(`  before: ${top(row.result.reinforce)}`);
    console.log(`  after:  ${top(reinforce)}`);
    console.log(
      `  after, all skills: Math ${sum("m-")} points, Reading and Writing ${sum("rw-")} points`
    );
    if (write) {
      const { error: failed } = await db
        .from("exam_sittings")
        .update({ result: { ...row.result, reinforce } })
        .eq("id", row.id);
      if (failed) throw new Error(failed.message);
      console.log("  written");
    }
  }
  if (!write) console.log("\nRead only. Add --write to save.");
}

main().catch((e) => {
  console.error(e instanceof Error ? e.message : e);
  process.exit(1);
});
