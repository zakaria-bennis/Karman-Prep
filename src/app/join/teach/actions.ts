"use server";
// Open my tutor account, from the page an accepted applicant's email leads to. The rules: src/lib/apply/open-account.ts.
import { redirect } from "next/navigation";
import { openTutorAccount } from "@/lib/apply/open-account";
import { safeAuth } from "@/lib/auth/dev-auth";
import { resolveEffectiveClerkId } from "@/lib/supabase/queries/admin";

export async function openTutorAccountAction() {
  const { userId } = await safeAuth();
  if (!userId) redirect("/join/teach");
  const { clerkId, isImpersonating } = await resolveEffectiveClerkId(userId);
  if (isImpersonating) redirect("/join/teach");
  const opened = await openTutorAccount(clerkId).catch((e: unknown) => {
    console.error("[join/teach]", e instanceof Error ? e.message : e);
    return null;
  });
  if (!opened) redirect("/join/teach?error=1");
  redirect(opened === "tutor" ? "/tutor" : "/join/teach");
}
