import { z } from "zod";

export const quizNodeIdSchema = z.string().regex(/^(rw|ma)-\d{2}$/);
export const quizAttemptIdSchema = z.string().uuid();

export const recordQuizResponseSchema = z
  .object({
    attempt_id: z.string().uuid(),
    question_id: z.string().uuid(),
    student_answer: z.string().trim().min(1).max(32),
    response_time_seconds: z.number().int().min(0).max(86400),
  })
  .strict();

export const completeQuizSchema = z
  .object({
    attemptId: z.string().uuid(),
    nodeId: quizNodeIdSchema,
    subject: z.enum(["reading", "math"]),
  })
  .strict();

export const watchPercentageSchema = z.number().finite().min(0).max(100);

// Learn-map node actions (src/app/learn/actions.ts).
export const learnSubjectSchema = z.enum(["reading", "math"]);
