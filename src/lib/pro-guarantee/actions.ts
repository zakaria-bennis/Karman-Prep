"use server";

/*
 * The Pro guarantee's two acts: a student sends their claim (the final score report they uploaded,
 * and money back or more months), and an admin pays or refuses it with the reason recorded. The
 * upload itself is the score report route (/api/score-report), shared with the Cohort and Private.
 */
import { revalidatePath } from "next/cache";
import { adminOrNull } from "@/lib/auth/admin-guard";
import { safeAuth } from "@/lib/auth/dev-auth";
import { resolveEffectiveClerkId } from "@/lib/supabase/queries/admin";
import { claimSchema, decisionSchema } from "./rules";
import { decideClaim, sendClaim } from "./store";
import { PRO_WORDS } from "./words";

export async function actionSendProClaim(
  input: unknown
): Promise<{ ok: true } | { ok: false; error: string }> {
  const parsed = claimSchema.safeParse(input);
  if (!parsed.success) return { ok: false, error: PRO_WORDS.claim.errors.save };
  const { userId } = await safeAuth();
  if (!userId) return { ok: false, error: PRO_WORDS.claim.errors.signin };
  // an admin looking at a student's portal cannot claim for them
  const { clerkId, isImpersonating } = await resolveEffectiveClerkId(userId);
  if (isImpersonating) return { ok: false, error: PRO_WORDS.claim.errors.signin };
  const sent = await sendClaim(clerkId, parsed.data);
  if (sent.ok) {
    revalidatePath("/dashboard/student");
    return { ok: true };
  }
  return {
    ok: false,
    error:
      sent.why === "report" || sent.why === "save"
        ? PRO_WORDS.claim.errors.save
        : PRO_WORDS.why[sent.why],
  };
}

export async function actionDecideProClaim(
  input: unknown
): Promise<{ ok: boolean; error?: string }> {
  const parsed = decisionSchema.safeParse(input);
  if (!parsed.success) return { ok: false, error: "Check the form: a refusal needs its reason." };
  const admin = await adminOrNull();
  if (!admin) return { ok: false, error: "Admins only." };
  const done = await decideClaim(parsed.data, admin.clerkId);
  if (done.ok) revalidatePath("/admin/claims");
  return done;
}
