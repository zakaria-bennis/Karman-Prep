/*
 * One exam at a time: which of a student's exams still has time on its clock. An exam whose time ran out is
 * not running, even before anyone has opened it to have it scored, so it never holds back a new one. Pure.
 */
import { examName, isPlacement } from "./placement";
import { endsAt, stageOf } from "./plan";
import type { SittingRecord } from "./store";

/** Whether an exam's own clock can still be going: past its end it never is. */
export function stillRuns(s: SittingRecord, now: Date): boolean {
  if (s.completedAt || stageOf(s.plan, now).stage === "done") return false;
  const end = endsAt(s.plan);
  return end !== null && now < end;
}

/** The exam that is running now, `except` one sitting left out. */
export const runningExam = (sittings: readonly SittingRecord[], now: Date, except?: string) =>
  sittings.find((s) => s.id !== except && stillRuns(s, now)) ?? null;

const stillRunning = (form: number) =>
  `${isPlacement(form) ? "The placement exam" : examName(form, true)} is still running.`;

/** What a student who starts another one reads as they are taken back to it. */
export const runningWords = (form: number) => `${stillRunning(form)} Taking you back to it.`;

/** And what they read once they are there (ledBackPath, placement.ts). */
export const ledBackWords = (form: number) => `${stillRunning(form)} You are back in it.`;
