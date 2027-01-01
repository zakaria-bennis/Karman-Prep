/*
 * Server only. Answers that reach Karman after a module's time ran out, from a device that had no connection
 * (or no battery) by then. What counts is when an answer was given, not when it arrived: one given in time
 * is kept and graded, however late it comes, until the exam has its result. One given after the time ran
 * out is not. A module the student handed in themselves is never changed.
 */
import { rowsFor } from "./answers";
import { gradedAnswers, gradeModule } from "./grading";
import {
  MODULE_INFO,
  MODULE_ORDER,
  deadlineOf,
  ranOut,
  routeModule2,
  type PlannedModule,
} from "./plan";
import { questionReader, type ReadQuestions } from "./question-reader";
import { chooseRoute } from "./result";
import type { ExamAnswerInput } from "./service";
import { readResponses, savePlan, type SittingRecord } from "./store";

export async function keepLate(
  sitting: SittingRecord,
  part: PlannedModule,
  answers: readonly ExamAnswerInput[],
  now: Date,
  read: ReadQuestions = questionReader()
): Promise<void> {
  if (sitting.completedAt || !ranOut(part, now)) return;
  const deadline = deadlineOf(part)!.getTime();
  const rows = rowsFor(part, answers, now).filter(
    (r) => r.answered_at && Date.parse(r.answered_at) <= deadline
  );
  if (!rows.length) return;
  const before = new Map((await readResponses(sitting.id)).map((r) => [r.question_id, r]));
  const at = (time: string | null | undefined) => (time ? Date.parse(time) : 0);
  // nothing here that Karman does not have: the module stays as it was graded
  if (!rows.some((r) => at(r.answered_at) > at(before.get(r.question_id)?.answered_at))) return;
  // the time worked and the bookmark Karman has stay, where this device says less of them
  const latest = rows.map((r) => {
    const had = before.get(r.question_id);
    return {
      ...r,
      seconds: Math.max(r.seconds, had?.seconds ?? 0),
      flagged: r.flagged || !!had?.flagged,
    };
  });
  await gradeModule(sitting, part, read, latest);

  // Module 2 was chosen without these answers. While nothing of it is answered it is chosen again.
  const next = sitting.plan.modules[MODULE_ORDER.indexOf(part.key) + 1];
  if (!part.endedAt || !sitting.plan.module2 || (next?.key !== "rw2" && next?.key !== "m2")) return;
  if (!next.kind || next.endedAt || next.questionIds.some((id) => before.get(id)?.answer)) return;
  const graded = await gradedAnswers(sitting, sitting.plan, [part.key], read);
  const route = chooseRoute(MODULE_INFO[next.key].section, graded);
  if (route === next.kind) return;
  const from = next.startedAt ? new Date(next.startedAt) : undefined;
  await savePlan(
    sitting.id,
    sitting.plan,
    routeModule2(sitting.plan, next.key, route, undefined, from)
  );
}
