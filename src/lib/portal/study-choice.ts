/*
 * The two choices a study plan is built from, kept with the account (student_settings.prefs, under
 * `studyPlan`) so the plan the level check ended in is the plan the portal's home shows, on any
 * device (founder, 2026-12-21). The hours a week come from the plan questions; the days are the ones
 * the student left switched on under their plan. Pure: safe on the client and the server.
 */
import { z } from "zod";

export const studyChoiceSchema = z
  .object({
    /** Hours a week, as picked in the plan questions (2, 5, 8 or 12), or null when never asked. */
    hours: z.number().int().min(1).max(40).nullable(),
    /** The weekdays they study, 0 (Sunday) to 6. */
    days: z.array(z.number().int().min(0).max(6)).min(1).max(7),
  })
  .strict();
export type StudyChoice = z.infer<typeof studyChoiceSchema>;

/** The key in `prefs`. */
export const STUDY_CHOICE_KEY = "studyPlan";

/** The saved choices, or null for a student who has no plan yet. */
export function readStudyChoice(prefs: unknown): StudyChoice | null {
  if (typeof prefs !== "object" || prefs === null) return null;
  const read = studyChoiceSchema.safeParse((prefs as Record<string, unknown>)[STUDY_CHOICE_KEY]);
  return read.success ? read.data : null;
}
