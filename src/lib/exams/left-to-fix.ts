/*
 * Server only. What a finished exam's results offer to fix (founder, 2026-12-24): how many of the questions
 * missed in it have not been answered right since, by the same rule the review starts from
 * (src/lib/play/server/missed.ts). It never keeps a student from their score: a read that fails is null.
 */
import "server-only";
import { missedQuestions } from "@/lib/play/server/missed";

export async function leftToFix(sitting: {
  studentId: string;
  form: number;
}): Promise<number | null> {
  try {
    const missed = await missedQuestions(sitting.studentId);
    return missed.filter((m) => m.exam === sitting.form).length;
  } catch (error) {
    console.error("[exams] what is left to fix could not be read", error);
    return null;
  }
}
