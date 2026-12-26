"use server";
// A remix (src/lib/remix): opening the one a student was given, answering it, and saying something is wrong
// with it. Asking for one is POST /api/play/remix, since writing it takes a minute or two.
import { z } from "zod";
import { studentId } from "@/lib/play/server/student-id";
import { answerRemix, openRemix, reportRemix, type RemixToPlay } from "@/lib/remix/remix";
import { remixAnswerInput, remixProblemInput } from "@/lib/remix/settings";
import type { CloseAnswer } from "@/lib/quiz-session";
import type { StudentQuizReview } from "@/types/quiz";

export async function actionOpenRemix(input: unknown): Promise<RemixToPlay | null> {
  const id = z.string().uuid().safeParse(input);
  const student = await studentId().catch(() => null);
  if (!id.success || !student) return null;
  try {
    return await openRemix(student, id.data);
  } catch (error) {
    console.error("[remix] could not be opened:", error);
    return null;
  }
}

export async function actionAnswerRemix(
  input: unknown
): Promise<StudentQuizReview | CloseAnswer | null> {
  const parsed = remixAnswerInput.safeParse(input);
  const student = await studentId().catch(() => null);
  if (!parsed.success || !student) return null;
  try {
    return await answerRemix(student, parsed.data.remixId, parsed.data.answer);
  } catch (error) {
    console.error("[remix] could not be answered:", error);
    return null;
  }
}

export async function actionReportRemix(input: unknown): Promise<{ ok: boolean }> {
  const parsed = remixProblemInput.safeParse(input);
  const student = await studentId().catch(() => null);
  if (!parsed.success || !student) return { ok: false };
  try {
    await reportRemix(student, parsed.data.remixId, parsed.data.problem);
    return { ok: true };
  } catch (error) {
    console.error("[remix] could not be reported:", error);
    return { ok: false };
  }
}
