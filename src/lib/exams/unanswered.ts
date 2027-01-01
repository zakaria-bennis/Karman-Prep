/*
 * Server only. An exam that ended with no answer in it at all was not taken: it is put away, so it is never a
 * score, a finished exam or a homework done, and the student can still take it. One answer makes it an exam,
 * scored as any other. Only an exam whose every question was read back, each of them blank, is put away: a read
 * that comes back short never takes an exam from a student.
 */
import { deleteUnfinished, readResponses, type SittingRecord } from "./store";

export async function putAwayUnanswered(sitting: SittingRecord): Promise<boolean> {
  const asked = sitting.plan.modules.flatMap((m) => m.questionIds);
  const rows = new Map((await readResponses(sitting.id)).map((r) => [r.question_id, r]));
  if (!asked.length || !asked.every((id) => rows.has(id))) return false;
  if ([...rows.values()].some((r) => r.answer?.trim())) return false;
  await deleteUnfinished(sitting.id);
  return true;
}
