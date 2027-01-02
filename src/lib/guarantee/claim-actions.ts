"use server";

/*
 * Settings, Guarantee, for a Cohort or Private student: where they stand, read when the folder opens, and the
 * claim they send with the final score report they uploaded (/api/score-report). And the admin's decision.
 */
import { revalidatePath } from "next/cache";
import { adminOrNull } from "@/lib/auth/admin-guard";
import { ownStudent, viewedStudent, type Failure } from "@/lib/portal/own-student";
import { emptySchema } from "@/lib/portal/settings-schemas";
import {
  finishClaimSchema,
  guaranteeClaimSchema,
  guaranteeDecisionSchema,
  type ClaimRefusal,
  type GuaranteeView,
} from "./claim-rules";
import {
  decideGuaranteeClaim,
  finishGuaranteeClaim,
  loadGuarantee,
  sendGuaranteeClaim,
  type DecideResult,
} from "./claim-store";
import { CLAIM_WORDS as W } from "./claim-words";
import { START_UNREAD } from "./start-words";

export async function actionGuarantee(
  input: unknown
): Promise<{ ok: true; view: GuaranteeView | null } | Failure> {
  if (!emptySchema.safeParse(input).success) return { ok: false, error: START_UNREAD };
  const who = await viewedStudent();
  if (!who.ok) return who;
  try {
    return { ok: true, view: await loadGuarantee(who.student) };
  } catch (e) {
    console.error("[guarantee] not read:", e instanceof Error ? e.message : e);
    return { ok: false, error: START_UNREAD };
  }
}

export async function actionSendGuaranteeClaim(
  input: unknown
): Promise<{ ok: true } | { ok: false; error?: string; why?: ClaimRefusal }> {
  const parsed = guaranteeClaimSchema.safeParse(input);
  if (!parsed.success) return { ok: false, error: W.claim.errors.save };
  // an admin looking at a student's portal cannot claim for them
  const who = await ownStudent();
  if (!who.ok) return who;
  try {
    const sent = await sendGuaranteeClaim(who.student, parsed.data);
    if (sent.ok) return { ok: true };
    if (sent.why === "report" || sent.why === "save")
      return { ok: false, error: W.claim.errors[sent.why] };
    return { ok: false, why: sent.why };
  } catch (e) {
    console.error("[guarantee] claim not sent:", e instanceof Error ? e.message : e);
    return { ok: false, error: W.claim.errors.save };
  }
}

export async function actionDecideGuaranteeClaim(input: unknown): Promise<DecideResult> {
  const parsed = guaranteeDecisionSchema.safeParse(input);
  if (!parsed.success) return { ok: false, error: "Check the form: a refusal needs its reason." };
  const admin = await adminOrNull();
  if (!admin) return { ok: false, error: "Admins only." };
  const done = await decideGuaranteeClaim(parsed.data, admin.clerkId);
  if (done.ok) revalidatePath("/admin/claims");
  return done;
}

/** Adds the free Pro an approved claim is still owed (it failed when the claim was approved). */
export async function actionFinishGuaranteeClaim(input: unknown): Promise<DecideResult> {
  const parsed = finishClaimSchema.safeParse(input);
  if (!parsed.success) return { ok: false, error: "That claim was not found." };
  const admin = await adminOrNull();
  if (!admin) return { ok: false, error: "Admins only." };
  const done = await finishGuaranteeClaim(parsed.data.id);
  if (done.ok) revalidatePath("/admin/claims");
  return done;
}
