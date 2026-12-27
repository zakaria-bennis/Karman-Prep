"use server";

import { z } from "zod";
import { reviewDailyAnswer } from "@/lib/daily-challenge/server";
import { CLOSE } from "@/lib/quiz-session";
import { safeAuth } from "@/lib/auth/dev-auth";
import { fetchUserRole } from "@/lib/supabase/queries/admin";
import { awardForAnswer, type AwardPoints } from "@/lib/quiz/points";
import { dailyPointKey } from "@/lib/coins/award-keys";
import { challengeStats, othersLine, recordChallengeAnswer } from "@/lib/daily-ten/challenge";

const answerSchema = z
  .object({
    subject: z.enum(["math", "reading"]),
    day: z.string().regex(/^\d{4}-\d{2}-\d{2}$/),
    questionId: z.string().uuid(),
    answer: z.string().trim().min(1).max(200),
  })
  .strict();

export async function actionReviewDailyAnswer(input: unknown) {
  const parsed = answerSchema.parse(input);
  const { userId } = await safeAuth();
  const student =
    userId && ["student", "admin"].includes((await fetchUserRole(userId)) ?? "") ? userId : null;
  return reviewAnswer(parsed, student);
}

/** Free for everyone: never counted toward Free's 100, never limited (founder, 2026-11-23). Only a
 *  student's FIRST answer of the day for a subject is kept, and only that one can earn points: the
 *  review shows the right answer, so a second try must pay nothing. Keeping the answer is the claim
 *  (one row per student, subject and day), so two answers sent at once still pay at most once. A
 *  signed-out visitor, a parent or a tutor gets the review only. */
async function reviewAnswer(parsed: z.infer<typeof answerSchema>, studentId: string | null) {
  const graded = await reviewDailyAnswer(
    parsed.subject,
    parsed.day,
    parsed.questionId,
    parsed.answer
  );
  if (graded.close) return CLOSE;
  let points: AwardPoints = 0;
  if (studentId) {
    const first = await recordChallengeAnswer({
      day: parsed.day,
      subject: parsed.subject,
      clerkId: studentId,
      questionId: parsed.questionId,
      answer: parsed.answer,
      correct: graded.review.isCorrect,
    });
    if (first)
      points = await awardForAnswer({
        key: dailyPointKey(studentId, parsed.day, parsed.subject),
        clerkId: studentId,
        correct: graded.review.isCorrect,
        difficulty: graded.difficulty,
        skillId: graded.skillId,
      });
  }
  // How everyone did, shown with the worked explanation.
  const others = othersLine(await challengeStats(parsed.day, parsed.subject, parsed.questionId));
  return { ...graded.review, points, others };
}
