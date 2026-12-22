"use server";
// The ask bar in an explanation: one question in, one short answer out (src/lib/question-ask). Off unless
// QUESTION_ASK=on.
import { safeAuth } from "@/lib/auth/dev-auth";
import { fetchUserRole } from "@/lib/supabase/queries/admin";
import { askAboutQuestion, type AskResult } from "@/lib/question-ask/ask";
import { askInput } from "@/lib/question-ask/model";

export async function actionAskAboutQuestion(input: unknown): Promise<AskResult> {
  const parsed = askInput.safeParse(input);
  const { userId } = await safeAuth();
  if (!parsed.success || !userId) return { ok: false, why: "error" };
  try {
    if (!["student", "admin"].includes((await fetchUserRole(userId)) ?? ""))
      return { ok: false, why: "closed" };
    return await askAboutQuestion(userId, parsed.data);
  } catch (error) {
    console.error("[question-ask] failed:", error);
    return { ok: false, why: "error" };
  }
}
