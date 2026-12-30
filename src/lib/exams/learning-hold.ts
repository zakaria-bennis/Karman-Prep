/*
 * Exams whose questions do not learn from students' answers for now. An exam on this list is scored by its
 * questions' own 1 to 7 ratings: nothing is learned from its sittings (calibration.ts), and any values learned before
 * are not used (grading.ts). Its answers are kept as always, so the exam can be checked on them.
 *
 * The placement exam waits until it has been checked on real students (founder, 2026-12-30: "Hold the placement
 * exam"). It has no easy questions, so for a student with few right answers a small change in the questions' values
 * can move the very same answers' score by more than 100 points.
 *
 * To end the hold, take the exam off this list. Its first sitting to finish after that learns from every answer kept.
 */
import type { EngineItem } from "@/lib/sat-engine/params";
import { PLACEMENT_FORM } from "./placement";

export const LEARNING_ON_HOLD: readonly number[] = [PLACEMENT_FORM];

export const learningOnHold = (form: number) => LEARNING_ON_HOLD.includes(form);

/** A question as this exam's scoring may see it: without its learned values while the exam is on hold. */
export function scoredAs(form: number, item: EngineItem): EngineItem {
  if (!item.calibrated || !learningOnHold(form)) return item;
  const { calibrated: _learned, ...own } = item;
  return own;
}
