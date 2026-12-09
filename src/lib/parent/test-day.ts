/*
 * Test day for the parent (founder, 2026-11-12): the label for the days left to the SAT the student
 * picked (the count itself is daysUntil, src/lib/dates/test-day.ts), and the real College Board
 * scores a parent types in to sit next to the predicted one. Pure, so it is unit-tested.
 */
import { z } from "zod";

/** The first digital SAT in the US. Older paper scores are on another scale of difficulty. */
export const FIRST_DIGITAL_SAT = "2024-03-09";

const section = z.coerce
  .number({ message: "Each section is a number from 200 to 800." })
  .int("Each section is a whole number.")
  .min(200, "Each section is at least 200.")
  .max(800, "Each section is at most 800.")
  .refine((n) => n % 10 === 0, "SAT section scores end in 0.");

export const officialScoreInput = (today: string) =>
  z.object({
    studentId: z.string().uuid(),
    testDate: z
      .string()
      .regex(/^\d{4}-\d{2}-\d{2}$/, "Pick the test date.")
      .refine((d) => d >= FIRST_DIGITAL_SAT, "Only digital SAT scores (March 2024 on).")
      .refine((d) => d <= today, "That test date hasn't happened yet."),
    readingWriting: section,
    math: section,
  });

export interface OfficialScore {
  testDate: string;
  readingWriting: number;
  math: number;
  total: number;
}

/** "Today", "Tomorrow", "In 23 days". */
export function daysLeftLabel(days: number): string {
  if (days === 0) return "Today";
  if (days === 1) return "Tomorrow";
  return `In ${days} days`;
}
