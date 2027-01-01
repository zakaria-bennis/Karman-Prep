// A whole section as it is handed in (runs.ts, submitSection).
import { z } from "zod";

export const sectionSchema = z
  .object({
    runId: z.string().uuid(),
    sectionKey: z.string().min(1).max(8),
    answers: z.record(z.string().uuid(), z.string().max(200)),
    seconds: z.number().int().min(0).max(86400),
    /** Seconds spent on each question, timed on the device. Without it the section's time is
     *  split evenly, which once filled the Mistake Log with identical times. */
    times: z.record(z.string().uuid(), z.number().int().min(0).max(86400)).optional(),
    /** When each answer was given (kept-answers.ts): with two devices the later one is graded. */
    given: z.record(z.string().uuid(), z.string().datetime({ offset: true })).optional(),
  })
  .strict();
