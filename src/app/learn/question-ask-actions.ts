"use server";
// Under an answer of the ask bar: "This looks wrong", and that what was decided about it has been seen. The
// questions themselves go to /api/play/ask. Switched at /admin/ai.
import { z } from "zod";
import { safeAuth } from "@/lib/auth/dev-auth";
import { fetchUserRole } from "@/lib/supabase/queries/admin";
import { sawVerdicts } from "@/lib/question-ask/doubts";
import { answerLooksWrong, looksWrongInput } from "@/lib/question-ask/looks-wrong";

const mayAsk = async (userId: string) =>
  ["student", "admin"].includes((await fetchUserRole(userId)) ?? "");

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
