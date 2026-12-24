"use server";
// "Check my work" in an explanation (src/lib/quiz/check-work/work.ts). Off unless CHECK_WORK=on.
import { safeAuth } from "@/lib/auth/dev-auth";
import { fetchUserRole } from "@/lib/supabase/queries/admin";
import { checkStudentWork, workInput, type WorkResult } from "@/lib/quiz/check-work/work";

export async function actionCheckWork(input: unknown): Promise<WorkResult> {
  const parsed = workInput.safeParse(input);
  const { userId } = await safeAuth();
  if (!parsed.success || !userId) return { ok: false, why: "error" };
  try {
    if (!["student", "admin"].includes((await fetchUserRole(userId)) ?? ""))
      return { ok: false, why: "closed" };
    return await checkStudentWork(userId, parsed.data);
  } catch (error) {
    // the error is named, never quoted: it may hold what the student wrote
    console.error("[check-work] failed:", error instanceof Error ? error.name : "unknown");
    return { ok: false, why: "error" };
  }
}
