"use server";
// Bookmarks, tutor flags and problem reports from the quiz shell (quiz engine spec, Data).
import { z } from "zod";
import { safeAuth } from "@/lib/auth/dev-auth";
import { flagQuestion, removeFlag } from "@/lib/supabase/queries/quiz/flags";
import {
  getSavedFor,
  getSavedQuestion,
  setSavedQuestion,
  type SavedSource,
} from "@/lib/supabase/queries/quiz/saved";
import { hasTutor } from "@/lib/supabase/queries/quiz/tutor-link";

const questionId = z.string().uuid();
const nodeId = z.string().min(1).max(64).nullable();

async function student() {
  const { userId } = await safeAuth();
  if (!userId) throw new Error("Not authenticated");
  return userId;
}

/** Sets the bookmark to what the student asked for. A tutor flag is never removed by it. */
export async function actionSetBookmark(input: {
  questionId: string;
  on: boolean;
}): Promise<{ saved: SavedSource | null }> {
  const parsed = z.object({ questionId, on: z.boolean() }).parse(input);
  const userId = await student();
  if ((await getSavedQuestion(userId, parsed.questionId)) === "tutor_flag")
    return { saved: "tutor_flag" };
  await setSavedQuestion(userId, parsed.questionId, parsed.on ? "bookmark" : null);
  return { saved: parsed.on ? "bookmark" : null };
}

/** Takes a student's own flag off a question: it leaves the tutor's queue (unless the tutor has
 *  already dealt with it) and the question stays bookmarked. */
export async function actionRemoveTutorFlag(input: { questionId: string }) {
  const parsed = z.object({ questionId }).parse(input);
  const userId = await student();
  await removeFlag(userId, parsed.questionId);
  await setSavedQuestion(userId, parsed.questionId, "bookmark");
  return { saved: "bookmark" as const };
}

export async function actionFlagForTutor(input: {
  questionId: string;
  nodeId: string | null;
  note: string | null;
}) {
  const parsed = z
    .object({ questionId, nodeId, note: z.string().max(2000).nullable() })
    .parse(input);
  const userId = await student();
  // Every flag reaches the tutor's queue, filed under its skill when there is one.
  await flagQuestion({
    question_id: parsed.questionId,
    student_id: userId,
    node_id: parsed.nodeId ?? "unassigned",
    flag_note: parsed.note?.trim() || null,
  });
  await setSavedQuestion(userId, parsed.questionId, "tutor_flag");
}

export async function actionReportProblem(input: {
  questionId: string;
  nodeId: string | null;
  note: string;
}) {
  const parsed = z
    .object({ questionId, nodeId, note: z.string().trim().min(1).max(2000) })
    .parse(input);
  const userId = await student();
  // loaded here, like the alert below: quiz screens import this file, and the limit is server only
  const { withinLimit } = await import("@/lib/security/rate-limit");
  if (!(await withinLimit("form", userId))) throw new Error("Too many reports in a minute");
  const id = await flagQuestion({
    question_id: parsed.questionId,
    student_id: userId,
    // Filed apart from tutor flags so a content problem never reads as a request to the tutor.
    node_id: "problem-report",
    flag_note: `Problem report: ${parsed.note}`,
  });
  // the founder hears of it: the reason, the question and the reports page (never the student)
  if (id) {
    // loaded here, not at the top: quiz screens import this file, and the alert is server only
    const [{ alertQuizReport }, { later }] = await Promise.all([
      import("@/lib/quiz/report-alert"),
      import("@/lib/reserve/notify"),
    ]);
    // the email goes once the student has their answer: their next Submit waits for this action
    await later(() => alertQuizReport({ id, questionId: parsed.questionId, note: parsed.note }));
  }
}

/** What the quiz shell needs about the signed-in student: tutor link and saved markers. */
export async function actionQuizStudentState(input: {
  questionIds: string[];
}): Promise<{ hasTutor: boolean; saved: Record<string, SavedSource> }> {
  const { questionIds } = z.object({ questionIds: z.array(questionId).max(200) }).parse(input);
  const { userId } = await safeAuth();
  if (!userId) return { hasTutor: false, saved: {} };
  const [tutor, saved] = await Promise.all([hasTutor(userId), getSavedFor(userId, questionIds)]);
  return { hasTutor: tutor, saved };
}
