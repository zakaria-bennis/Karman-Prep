/*
 * Half done work is never handed in (founder, 2026-12-31): a mistake set and a time trial are what homework is
 * made of, so they are handed in once every question has an answer. Only the end of a time trial's clock hands one
 * in as it stands. Nothing answered is lost: the run stays open with its answers, and the student goes on. Pure.
 */
import { leftToAnswer } from "@/lib/play/left-to-answer";
import { TRIAL_GRACE_MS } from "@/lib/student/time-trial";
import type { RunRecord } from "./run-types";

/** Handed in with questions left empty while it could still go on. */
export class LeftEmptyError extends Error {
  constructor(readonly left: number) {
    super(leftToAnswer(left));
  }
}

/** Whether a round's clock has run out, or is about to: a device hands it in as its own clock says. */
function outOfTime(
  run: Pick<RunRecord, "startedAt" | "form">,
  deviceSeconds: number,
  now: number
): boolean {
  const limit = run.form.sections[0]?.seconds;
  if (!limit) return false;
  // the server never heard of its Start: the device alone knows when that was
  const ran = run.form.waiting ? deviceSeconds * 1000 : now - Date.parse(run.startedAt);
  return !(ran < limit * 1000 - TRIAL_GRACE_MS);
}

/** Refuses a hand in with questions left empty. `can`: the questions the student was able to see. */
export function assertWhole(
  run: Pick<RunRecord, "startedAt" | "form">,
  can: readonly string[],
  has: (questionId: string) => boolean,
  deviceSeconds: number,
  now = Date.now()
): void {
  const left = can.filter((id) => !has(id)).length;
  if (left && !outOfTime(run, deviceSeconds, now)) throw new LeftEmptyError(left);
}
