/*
 * Server only. Marks a sitting's answers: a part as it closes (gradeModule), and parts already marked, read
 * back for routing and for the result (gradedAnswers). service.ts decides when.
 */
import { gradeAgainst } from "@/lib/assembler/run-view";
import { laterOf } from "./answers";
import { scoredAs } from "./learning-hold";
import { moduleOf, type ModuleKey, type PlannedModule, type SittingPlan } from "./plan";
import type { ReadQuestions } from "./question-reader";
import type { ExamQuestion } from "./questions";
import type { GradedAnswer } from "./result";
import {
  readResponses,
  skill72Tags,
  writeResponses,
  type ResponseRow,
  type SittingRecord,
} from "./store";

function graded(
  form: number,
  part: PlannedModule,
  questions: Map<string, ExamQuestion>,
  saved: Map<string, ResponseRow>
): { rows: ResponseRow[]; answers: GradedAnswer[] } {
  const rows: ResponseRow[] = [];
  const answers: GradedAnswer[] = [];
  part.questionIds.forEach((id, position) => {
    const q = questions.get(id);
    const prior = saved.get(id);
    const answer = prior?.answer ?? null;
    const correct = q && answer ? gradeAgainst(answer, q.snapshot) : false;
    const trial = part.trialIds.includes(id);
    rows.push({
      module: part.key,
      position,
      question_id: id,
      answer,
      is_correct: correct,
      trial,
      seconds: prior?.seconds ?? 0,
      changes: prior?.changes ?? 0,
      flagged: prior?.flagged ?? false,
      answered_at: prior?.answered_at ?? null,
    });
    if (q)
      answers.push({
        module: part.key,
        item: scoredAs(form, q.engine),
        correct,
        trial,
        answered: !!answer,
        seconds: prior?.seconds ?? 0,
        skill72: null,
      });
  });
  return { rows, answers };
}

/** Grades a module from its saved answers; `latest` (the submit's own answers) is laid over them, so
 *  a submit sent again after one that failed halfway grades what the student has now. */
export async function gradeModule(
  sitting: SittingRecord,
  part: PlannedModule,
  read: ReadQuestions,
  latest: readonly ResponseRow[] = []
): Promise<GradedAnswer[]> {
  const [questions, responses] = await Promise.all([
    read(part.questionIds),
    readResponses(sitting.id),
  ]);
  const saved = new Map(
    responses.filter((r) => r.module === part.key).map((r) => [r.question_id, r])
  );
  for (const row of latest) saved.set(row.question_id, laterOf(saved.get(row.question_id), row));
  const { rows, answers } = graded(sitting.form, part, questions, saved);
  await writeResponses(sitting.id, rows);
  return answers;
}

/** Graded answers of modules already graded (from the saved rows). */
export async function gradedAnswers(
  sitting: SittingRecord,
  plan: SittingPlan,
  keys: readonly ModuleKey[],
  read: ReadQuestions
) {
  const modules = keys.map((key) => moduleOf(plan, key));
  const ids = modules.flatMap((m) => m.questionIds);
  const [questions, responses, tags] = await Promise.all([
    read(ids),
    readResponses(sitting.id),
    skill72Tags(ids),
  ]);
  const byId = new Map(responses.map((r) => [r.question_id, r]));
  const answers: GradedAnswer[] = [];
  for (const part of modules) {
    for (const id of part.questionIds) {
      const q = questions.get(id);
      const row = byId.get(id);
      if (!q) continue;
      const correct =
        row?.is_correct ?? (row?.answer ? gradeAgainst(row.answer, q.snapshot) : false);
      answers.push({
        module: part.key,
        item: scoredAs(sitting.form, q.engine),
        correct,
        trial: part.trialIds.includes(id),
        answered: !!row?.answer,
        seconds: row?.seconds ?? 0,
        skill72: tags.get(id) ?? null,
      });
    }
  }
  return answers;
}
