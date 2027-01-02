"use server";
/*
 * "I'm a parent" at sign-up (founder, 2026-11-08: parents get their own account type). The
 * account becomes a parent account at once, and the questions go on, asked about their student
 * (founder, 2026-11-25). The parent links to their child afterward, from the parent portal.
 */
import { redirect } from "next/navigation";
import { safeAuth } from "@/lib/auth/dev-auth";
import { ensureUserRow } from "@/lib/auth/ensure-user";
import { becomeParent } from "@/lib/parent/account";
import { becomeStudent } from "@/lib/parent/back-to-student";
import { resolveEffectiveClerkId } from "@/lib/supabase/queries/admin";

const VIEWING = "You're viewing as someone else, so nothing can be changed.";

export async function startParentAccountAction(): Promise<{ error: string } | { ok: true }> {
  const { userId: realUserId } = await safeAuth();
  if (!realUserId) redirect("/auth/sign-in?redirect_url=/onboarding");
  const { clerkId, isImpersonating } = await resolveEffectiveClerkId(realUserId);
  // an admin only viewing as someone changes nothing, as in the portal's settings actions
  if (isImpersonating) return { error: VIEWING };
  const result = await becomeParent(clerkId);
  if (!result.ok) {
    return {
      error:
        "This account is already set up as a student or tutor. Sign up with another email for the parent account.",
    };
  }
  return { ok: true };
}

/** "I'm the student", from somebody who said parent first: their account is a student's again, while nothing hangs on
 *  the parent's. */
export async function startStudentAccountAction(): Promise<{ error: string } | { ok: true }> {
  const { userId: realUserId } = await safeAuth();
  if (!realUserId) redirect("/auth/sign-in?redirect_url=/onboarding");
  const { clerkId, isImpersonating } = await resolveEffectiveClerkId(realUserId);
  if (isImpersonating) return { error: VIEWING };
  // a new account has no record until it has answered
  await ensureUserRow(clerkId);
  if (!(await becomeStudent(clerkId)))
    return {
      error:
        "This is a parent account already in use. Sign up with another email for your own account.",
    };
  return { ok: true };
}
