/*
 * Server only. An exam left until its time ran out is over, though no page of its own was opened since: Today
 * once called it due for days, with no score, no streak day and no coins, until the student opened the Exams page.
 */
import { isGone } from "./exam-error";
import { learnLater } from "./learn-later";
import { advance } from "./service";
import { stillRuns } from "./running";
import { sittingById, studentFacts } from "./store";

/** Ends and scores each of these unfinished sittings whose time is up, the oldest first (each is scored against
 *  the exams before it). True when one is now over, so what was read of the exams is to be read again. One still
 *  running is left alone; one that cannot be ended now stays as it is, for its own page to try. */
export async function endLeftExams(
  studentId: string,
  unfinished: readonly { id: string; started_at: string }[],
  now: Date
): Promise<boolean> {
  let ended = false;
  let userId: string | null | undefined;
  for (const { id } of unfinished.toSorted((a, b) => a.started_at.localeCompare(b.started_at)))
    try {
      const sitting = await sittingById(id);
      if (!sitting || sitting.studentId !== studentId || stillRuns(sitting, now)) continue;
      // finished in another tab meanwhile
      if (sitting.completedAt) {
        ended = true;
        continue;
      }
      userId ??= (await studentFacts(studentId)).userId;
      const moved = await advance(sitting, now, userId);
      if (moved.sitting.completedAt) ended = true;
      learnLater(sitting.form, moved.finishedNow);
    } catch (error) {
      // put away: what was read of the exams is to be read again
      if (isGone(error)) {
        ended = true;
        continue;
      }
      console.error("[exams] an exam out of time could not be ended", error);
    }
  return ended;
}
