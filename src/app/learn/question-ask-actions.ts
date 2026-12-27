"use server";
// The ask bar in an explanation: one question in, one short answer out (src/lib/question-ask), and "This
// looks wrong" under an answer. Switched at /admin/ai.
import { z } from "zod";
import { safeAuth } from "@/lib/auth/dev-auth";
import { fetchUserRole } from "@/lib/supabase/queries/admin";
import { askAboutQuestion, type AskResult } from "@/lib/question-ask/ask";
import { sawVerdicts } from "@/lib/question-ask/doubts";
import { answerLooksWrong, looksWrongInput } from "@/lib/question-ask/looks-wrong";
import { askInput } from "@/lib/question-ask/model";

const mayAsk = async (userId: string) =>
  ["student", "admin"].includes((await fetchUserRole(userId)) ?? "");

export async function actionAskAboutQuestion(input: unknown): Promise<AskResult> {
  const parsed = askInput.safeParse(input);
  const { userId } = await safeAuth();
  if (!parsed.success || !userId) return { ok: false, why: "error" };
  try {
    if (!(await mayAsk(userId))) return { ok: false, why: "closed" };
    return await askAboutQuestion(userId, parsed.data);
  } catch (error) {
    console.error("[question-ask] failed:", error);
    return { ok: false, why: "error" };
  }
}

/** Whether a person will look at the answer. */
export async function actionAnswerLooksWrong(input: unknown): Promise<boolean> {
  const parsed = looksWrongInput.safeParse(input);
  const { userId } = await safeAuth();
  if (!parsed.success || !userId) return false;
  try {
    return (await mayAsk(userId)) && (await answerLooksWrong(userId, parsed.data));
  } catch (error) {
    // the error is named, never quoted: it may hold what the student wrote
    console.error("[question-ask] not reported:", error instanceof Error ? error.name : "unknown");
    return false;
  }
}

/** What was decided about their reports has been on their screen, so it is not said again. */
export async function actionSawVerdicts(input: unknown): Promise<void> {
  const parsed = z.array(z.string().uuid()).min(1).max(10).safeParse(input);
  const { userId } = await safeAuth();
  if (!parsed.success || !userId) return;
  await sawVerdicts(userId, parsed.data).catch((e: Error) =>
    console.error("[question-ask] not marked as seen:", e.message)
  );
}
