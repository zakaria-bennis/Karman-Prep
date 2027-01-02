/*
 * Work already begun can be finished when a plan's questions have run out since (Pro ended in the middle of it).
 * Never a way round Free's 50 questions: a Free student begins at most one Daily 10 a day, and only a set or a
 * time trial that a wider plan started is finished here. A mistake set is made to fit what the plan has left, less
 * what other sets already begun hold (plan-room.ts idsThatFit), so one they began is always finished whole: nothing
 * they answered in it is thrown away (2026-12-29). Endless has no end of its own to reach. Pure.
 */
import type { PlayForm } from "@/lib/play/types";
import type { RunForm, RunRecord } from "./run-types";

/** A mistake set (src/lib/play/mistake-set.ts): graded at its end, all at once (mistake-set-run.ts). */
export const isMistakeSet = (run: {
  kind: string;
  form: { grading?: RunForm["grading"]; play?: { mode?: string } };
}): boolean =>
  run.kind === "practice-set" && run.form.grading === "end" && run.form.play?.mode === "review";

/** As much of a run as says whether it may go on. */
type Begun = {
  kind: RunRecord["kind"];
  form: {
    grading?: RunForm["grading"];
    play?: Pick<PlayForm, "mode" | "practiceSet">;
    waiting?: true;
  };
};

/** A time trial made ready on a wider plan than the student's now, and never begun: it is not theirs to begin. */
export const beyondPlan = (run: Begun, access: { practiceSet: boolean }): boolean =>
  run.kind === "time-trial" &&
  !!run.form.waiting &&
  run.form.play?.practiceSet === false &&
  access.practiceSet;

/** Whether this run may go on past the plan's last question. `answered`: how many of its answers are saved. */
export function mayFinish(run: Begun, answered: number): boolean {
  if (run.kind === "daily-ten" || isMistakeSet(run)) return answered > 0;
  const play = run.form.play;
  if (!play || play.practiceSet !== false || play.mode === "endless") return false;
  // a time trial is handed in whole: it is begun once its clock runs
  return run.kind === "time-trial" ? !run.form.waiting : answered > 0;
}
