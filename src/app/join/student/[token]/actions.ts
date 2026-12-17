"use server";
/*
 * The student answers a parent's invite: connect, or don't. Both act only for the signed-in account
 * (never an id from the form) and both end at the free test, a fixed address. The rules and the
 * threat model are in src/lib/parent/student-invites.ts.
 */
import { cookies } from "next/headers";
import { redirect } from "next/navigation";
import { z } from "zod";
import { safeAuth } from "@/lib/auth/dev-auth";
import { ensureUserRow } from "@/lib/auth/ensure-user";
import { mayConnectParent } from "@/lib/parent/plan-gate";
import { acceptStudentInvite, declineStudentInvite } from "@/lib/parent/student-invites";
import { INVITE_TOKEN_PATTERN } from "@/lib/parent/invite-core";
import { INVITE_COOKIE, signUpForInvite } from "@/lib/parent/invite-resume";
import { STUDENT_INVITE_NEXT, studentInvitePath } from "@/lib/parent/student-invite-model";
import { untypedAdmin } from "@/lib/school/db";
import { resolveEffectiveClerkId } from "@/lib/supabase/queries/admin";

const tokenSchema = z.string().regex(INVITE_TOKEN_PATTERN);

/** The signed-in account answering, or a redirect to sign-up that comes back to the same link. */
async function answering(token: string) {
  const { userId: realUserId } = await safeAuth();
  if (!realUserId) redirect(signUpForInvite(token, STUDENT_INVITE_NEXT));
  const { clerkId, isImpersonating } = await resolveEffectiveClerkId(realUserId);
  // an admin viewing as someone never accepts an invite, or changes the account, for them
  if (isImpersonating) redirect(studentInvitePath(token));
  await ensureUserRow(clerkId);
  const { data } = await untypedAdmin()
    .from("users")
    .select("id, role")
    .eq("clerk_id", clerkId)
    .maybeSingle();
  if (!data) redirect(`${studentInvitePath(token)}?error=account`);
  return { id: data.id as string, role: (data.role as string | null) ?? null, clerkId };
}

export async function acceptStudentInviteAction(formData: FormData) {
  const parsed = tokenSchema.safeParse(formData.get("token"));
  if (!parsed.success) redirect(STUDENT_INVITE_NEXT);
  const token = parsed.data;
  const me = await answering(token);
  // a parent portal comes with Pro, Cohort and Private only (src/lib/parent/plan-rule.ts): on Free
  // or Practice nothing connects, and the invite stays open, so it still works after an upgrade
  if (!(await mayConnectParent(me.clerkId))) redirect(`${studentInvitePath(token)}?error=plan`);
  const { outcome } = await acceptStudentInvite(token, me);
  (await cookies()).delete(INVITE_COOKIE);
  if (outcome !== "linked") redirect(`${studentInvitePath(token)}?error=${outcome}`);
  redirect(STUDENT_INVITE_NEXT);
}

export async function declineStudentInviteAction(formData: FormData) {
  const parsed = tokenSchema.safeParse(formData.get("token"));
  if (!parsed.success) redirect(STUDENT_INVITE_NEXT);
  const token = parsed.data;
  const me = await answering(token);
  await declineStudentInvite(token, me);
  (await cookies()).delete(INVITE_COOKIE);
  redirect(STUDENT_INVITE_NEXT);
}
