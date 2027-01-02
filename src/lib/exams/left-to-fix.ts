/*
 * Server only. What a finished exam's results offer to fix (founder, 2026-12-24): how many of the questions
 * missed in it have not been answered right since, by the same rule the review starts from
 * (src/lib/play/server/missed.ts). It never keeps a student from their score: a read that fails is null.
 */
import "server-only";
import type { ExamList, ExamListItem } from "@/lib/exams/list-types";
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

/** An exam with mistakes still to put right, and how many. */
export type ExamToFix = { form: number; left: number };

/** The Exams page: the list, and with the week's exams used up or every exam taken, what to practice. */
export type ExamsPage = ExamList & { fix: ExamToFix | null };

/**
 * What to practice while the week's exams are used up (founder's list, item 59, 2026-12-25), or once every exam
 * is taken (founder, 2026-12-30): the last finished exam with a mistake still to put right. Null when none is left, or when that could not be read: the Exams page
 * then only says when the next one opens.
 */
export async function examToFix(
  studentId: string,
  exams: readonly Pick<ExamListItem, "form" | "completedAt">[]
): Promise<ExamToFix | null> {
  try {
    const left = new Map<number, number>();
    for (const m of await missedQuestions(studentId))
      if (m.exam !== undefined) left.set(m.exam, (left.get(m.exam) ?? 0) + 1);
    const last = exams
      .filter((e) => e.completedAt && left.has(e.form))
      .sort((a, b) => (b.completedAt ?? "").localeCompare(a.completedAt ?? ""))[0];
    return last ? { form: last.form, left: left.get(last.form) ?? 0 } : null;
  } catch (error) {
    console.error("[exams] what to practice before the next exam could not be read", error);
    return null;
  }
}
