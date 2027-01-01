/*
 * Server only. An exam that ended with no answer in it at all was not taken: it is put away, so it is never a
 * score, a finished exam or a homework done, and the student can still take it. One answer makes it an exam,
 * scored as any other. Only an exam whose every question was read back, each of them blank, is put away: a read
 * that comes back short never takes an exam from a student.
 * The student's other device may have answers on the way: it sends one three seconds after it was given. Put away
 * the moment the exam was handed in, those were lost with the whole exam (blind test, 2027-01-01, 3 of 3). So one
 * that has only just ended is looked at until they had the time to come.
 */
import { deleteUnfinished, readResponses, type SittingRecord } from "./store";

/** How long after its end an answer from another device may still come in, and how often it is looked for. */
const ON_THE_WAY_MS = 9_000;
const LOOK_MS = 500;

/** `away`: it was put away. `came`: its first answer came in while this waited, so what was read before is old. */
export async function putAwayUnanswered(
  sitting: SittingRecord
): Promise<{ away: boolean; came: boolean }> {
  const asked = sitting.plan.modules.flatMap((m) => m.questionIds);
  const until = Date.parse(sitting.plan.modules[3].endedAt ?? "") + ON_THE_WAY_MS;
  for (let came = false; ; came = true) {
    const rows = new Map((await readResponses(sitting.id)).map((r) => [r.question_id, r]));
    if (!asked.length || !asked.every((id) => rows.has(id))) return { away: false, came };
    if ([...rows.values()].some((r) => r.answer?.trim())) return { away: false, came };
    if (!(Date.now() < until)) break;
    await new Promise((done) => setTimeout(done, LOOK_MS));
  }
  await deleteUnfinished(sitting.id);
  return { away: true, came: false };
}
