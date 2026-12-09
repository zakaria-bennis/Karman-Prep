"use server";
/*
 * An adult opens a student's invite link and asks to be connected. That only claims the invite: the
 * student says yes or no in their own Settings, and nothing is visible before that. A new account
 * becomes a parent account; the student's own account is turned away before anything changes. The
 * rules and the threat model are in src/lib/parent/invites.ts.
 */
import { redirect } from "next/navigation";
import { z } from "zod";
import { safeAuth } from "@/lib/auth/dev-auth";
import { becomeParent } from "@/lib/parent/account";
import { claimInvite, viewInvite } from "@/lib/parent/invites";
import { PARENT_LINK_TOKEN_PATTERN } from "@/lib/parent/parent-invite-model";
import { untypedAdmin } from "@/lib/school/db";
import { resolveEffectiveClerkId } from "@/lib/supabase/queries/admin";

const tokenSchema = z.string().regex(PARENT_LINK_TOKEN_PATTERN);

export async function claimParentInviteAction(formData: FormData) {
  const parsed = tokenSchema.safeParse(formData.get("token"));
  if (!parsed.success) redirect("/dashboard/parent");
  const token = parsed.data;
  const page = `/join/parent/${token}`;
  const { userId: realUserId } = await safeAuth();
  if (!realUserId) redirect(`/auth/sign-in?redirect_url=${encodeURIComponent(page)}`);
  const { clerkId, isImpersonating } = await resolveEffectiveClerkId(realUserId);
  // an admin viewing as someone never claims an invite, or changes the account, for them
  if (isImpersonating) redirect(page);
  // the student opening their own link stays a student account
  const { data: me } = await untypedAdmin()
    .from("users")
    .select("id")
    .eq("clerk_id", clerkId)
    .maybeSingle();
  if (me) {
    const { outcome } = await viewInvite({ token }, me.id as string);
    if (outcome === "self") redirect(`${page}?error=self`);
    // taken, used, expired or already yours: the account is left as it is, and the page says why
    // (a new account never becomes a parent with no student)
    if (outcome !== "claimed") redirect(page);
  }
  const parent = await becomeParent(clerkId);
  if (!parent.ok) redirect(`${page}?error=role`);
  // a claim that still loses the race reads "Someone else opened this link" on the page
  await claimInvite({ token }, parent.userId);
  redirect(page);
}
