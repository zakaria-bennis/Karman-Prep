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
  writeMarks,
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

/** The same answer, given at the same moment. */
const same = (a: ResponseRow | undefined, b: ResponseRow) =>
  (a?.answer ?? null) === b.answer &&
  Date.parse(a?.answered_at ?? "0") === Date.parse(b.answered_at ?? "0");

/**
 * Grades a module from its saved answers; `latest` (the submit's own answers) is laid over them, so
 * a submit sent again after one that failed halfway grades what the student has now.
 *
 * The student's other device may save an answer while this runs. It was told "saved", and grading wrote the empty
 * answer it had read over it: the answer was gone until that device was touched again (blind test, 2027-01-01). So
 * only the marks are written, never an answer that was only read. A marked row takes no more saves
 * (save_exam_answers), so what stands after that is what the student gave, and is read once more.
 */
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
  const first = graded(sitting.form, part, questions, saved);
  const had = new Map(responses.map((r) => [r.question_id, r]));
  const mine = first.rows.filter((r) => !same(had.get(r.question_id), r));
  const rest = first.rows.filter((r) => !mine.includes(r));
  await Promise.all([writeResponses(sitting.id, mine), writeMarks(sitting.id, rest)]);

  const now = new Map((await readResponses(sitting.id)).map((r) => [r.question_id, r]));
  const came = rest.filter((r) => !same(now.get(r.question_id), r)).map((r) => r.question_id);
  if (!came.length) return first.answers;
  for (const id of came) saved.set(id, now.get(id)!);
  const again = graded(sitting.form, part, questions, saved);
  await writeMarks(
    sitting.id,
    again.rows.filter((r) => came.includes(r.question_id))
  );
  return again.answers;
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
