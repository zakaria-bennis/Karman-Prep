/*
 * Server only. Answers that reach Karman after a module ended: its time ran out while a device had no connection
 * (or no battery), or the student handed it in on another device. What counts is when an answer was given, not
 * when it arrived: one given before the module ended is kept and graded, however late it comes (wave 1, 2027-01-01:
 * answers given on a laptop seconds before the iPad handed in were blank). One given after it ended is not, and
 * then the one it replaced counts. Once the exam has its result they are taken for a few minutes more, and the
 * result is put right: the last module is scored the moment it is handed in, before the other device is heard.
 */
import { rowsFor } from "./answers";
import { resultOf } from "./exam-result";
import { gradedAnswers, gradeModule } from "./grading";
import {
  COUNTS_AFTER_RESULT_MS,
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
import {
  readResponses,
  replaceResult,
  savePlan,
  sittingById,
  studentFacts,
  type SittingRecord,
} from "./store";

const SCORED_WITHIN_MS = 6_000;
const LOOK_MS = 300;

export async function keepLate(
  sitting: SittingRecord,
  part: PlannedModule,
  answers: readonly ExamAnswerInput[],
  now: Date,
  read: ReadQuestions = questionReader()
): Promise<void> {
  if (!(part.endedAt || ranOut(part, now))) return;
  const over = sitting.plan.modules[3].endedAt;
  if (sitting.completedAt && (!over || now.getTime() - Date.parse(over) > COUNTS_AFTER_RESULT_MS))
    return;
  const ended = part.endedAt ? Date.parse(part.endedAt) : deadlineOf(part)!.getTime();
  const inTime = (at: string | null | undefined) => !!at && Date.parse(at) <= ended;
  const stood = answers.map((a) =>
    inTime(a.answeredAt) ? a : { ...a, ...a.earlier?.filter((e) => inTime(e.answeredAt)).at(-1) }
  );
  const rows = rowsFor(part, stood, now).filter(
    (r) => r.answered_at && Date.parse(r.answered_at) <= ended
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
  if (over) return rescore(sitting.id, now, read);

  // Module 2 was chosen without these answers. While nothing of it is answered it is chosen again: never after a
  // module handed in, for then it is open on the other device, and its questions would change there.
  if (!ranOut(part, now)) return;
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

/** The exam was handed in: scored without these answers, or about to be. Its result is made again with them. */
async function rescore(id: string, now: Date, read: ReadQuestions): Promise<void> {
  let sitting = await sittingById(id);
  // the hand-in that is scoring it now may have read its answers already
  for (let wait = 0; sitting && !sitting.completedAt && wait < SCORED_WITHIN_MS; wait += LOOK_MS) {
    await new Promise((done) => setTimeout(done, LOOK_MS));
    sitting = await sittingById(id);
  }
  // not scored yet: whoever scores it reads them
  if (!sitting?.completedAt) return;
  const { userId } = await studentFacts(sitting.studentId);
  await replaceResult(
    id,
    await resultOf(
      sitting,
      sitting.plan,
      userId,
      now,
      gradedAnswers(sitting, sitting.plan, MODULE_ORDER, read)
    )
  );
}
