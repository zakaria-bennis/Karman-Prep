/*
 * Work already begun can be finished when a plan's questions have run out since (Pro ended in the middle of it).
 * Never a way round Free's 50 questions: a Free student begins at most one Daily 10 a day, and only a set or a
 * time trial that a wider plan started is finished here. Endless has no end of its own to reach. Pure.
 */
import type { PlayForm } from "@/lib/play/types";
import type { RunRecord } from "./run-types";

/** As much of a run as says whether it may go on. */
type Begun = {
  kind: RunRecord["kind"];
  form: { play?: Pick<PlayForm, "mode" | "practiceSet">; waiting?: true };
};

/** Whether this run may go on past the plan's last question. `answered`: how many of its answers are saved. */
export function mayFinish(run: Begun, answered: number): boolean {
  if (run.kind === "daily-ten") return answered > 0;
  const play = run.form.play;
  if (!play || play.practiceSet !== false || play.mode === "endless") return false;
  // a time trial is handed in whole: it is begun once its clock runs
  return run.kind === "time-trial" ? !run.form.waiting : answered > 0;
}
