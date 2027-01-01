"use server";

// ============================================================
// Server actions — scholarship review queue (admin only).
// Each action: Zod-validates its input, checks the admin role on
// the server, then calls the scholarship service.
// ============================================================

import { revalidatePath } from "next/cache";
import { AdminRequiredError, requireAdmin, type AdminUser } from "@/lib/auth/admin-guard";
import { logAbout } from "@/lib/admin/portal/act-log";
import { tellScholarship } from "@/lib/mail/tell-answers";
import {
  approveClaimSchema,
  claimIdSchema,
  markBonusPaidSchema,
  payClaimSchema,
  rejectClaimSchema,
  type ClaimRow,
} from "@/lib/scholarship/schemas";
import {
  ScholarshipError,
  approveClaim,
  markBonusPaid,
  payClaim,
  rejectClaim,
  reopenClaim,
  rerunCheck,
  type ActionResult,
} from "@/lib/scholarship/service";

async function run(
  claimId: string | undefined,
  fn: (admin: AdminUser) => Promise<unknown>
): Promise<ActionResult> {
  try {
    const admin = await requireAdmin();
    await fn(admin);
    revalidatePath("/admin/scholarship");
    if (claimId) revalidatePath(`/admin/scholarship/${claimId}`);
    return { ok: true };
  } catch (err) {
    if (err instanceof ScholarshipError || err instanceof AdminRequiredError) {
      return { ok: false, error: err.message };
    }
    console.error("[admin/scholarship]", err);
    return { ok: false, error: "Something went wrong. Nothing was changed." };
  }
}

/** Decided, so it is written down (the action, and the words with the student's name), and the student hears it
 *  (Settings says we email them). Refunded with the bonus still to send is not the end: they hear once it is all
 *  paid. */
async function told(
  admin: AdminUser,
  decided: Promise<ClaimRow>,
  action: Parameters<typeof logAbout>[1],
  words: (name: string, row: ClaimRow) => string
): Promise<void> {
  const row = await decided;
  await logAbout(admin, action, row.user_id, (name) => words(name, row));
  await tellScholarship(row);
}
const dollars = (cents: number | null) =>
  ((cents ?? 0) / 100).toLocaleString("en-US", { style: "currency", currency: "USD" });

function invalid(error: { issues: { message: string }[] }): ActionResult {
  return { ok: false, error: error.issues[0]?.message ?? "Check the form and try again." };
}

export async function actionRerunScholarshipCheck(input: unknown): Promise<ActionResult> {
  const v = claimIdSchema.safeParse(input);
  if (!v.success) return invalid(v.error);
  return run(v.data.claimId, (admin) => rerunCheck(v.data.claimId, admin.userId));
}

export async function actionApproveScholarship(input: unknown): Promise<ActionResult> {
  const v = approveClaimSchema.safeParse(input);
  if (!v.success) return invalid(v.error);
  return run(v.data.claimId, (admin) =>
    told(
      admin,
      approveClaim(v.data.claimId, admin.userId, v.data),
      "scholarship approved",
      (name) => `Approved the scholarship claim of ${name}`
    )
  );
}

export async function actionRejectScholarship(input: unknown): Promise<ActionResult> {
  const v = rejectClaimSchema.safeParse(input);
  if (!v.success) return invalid(v.error);
  return run(v.data.claimId, (admin) =>
    told(
      admin,
      rejectClaim(v.data.claimId, admin.userId, v.data.reason),
      "scholarship rejected",
      (name) => `Rejected the scholarship claim of ${name}. Why: ${v.data.reason}`
    )
  );
}

export async function actionReopenScholarship(input: unknown): Promise<ActionResult> {
  const v = claimIdSchema.safeParse(input);
  if (!v.success) return invalid(v.error);
  return run(v.data.claimId, async (admin) => {
    const row = await reopenClaim(v.data.claimId, admin.userId);
    await logAbout(
      admin,
      "claim reopened",
      row.user_id,
      (name) => `Opened the scholarship claim of ${name} again`
    );
  });
}

export async function actionPayScholarship(input: unknown): Promise<ActionResult> {
  const v = payClaimSchema.safeParse(input);
  if (!v.success) return invalid(v.error);
  return run(v.data.claimId, (admin) =>
    told(
      admin,
      payClaim(v.data.claimId, admin.userId, v.data.paymentIntentId),
      "scholarship refunded",
      (name, row) => `Refunded ${dollars(row.refund_amount_cents)} to ${name} for the scholarship`
    )
  );
}

export async function actionMarkScholarshipBonusPaid(input: unknown): Promise<ActionResult> {
  const v = markBonusPaidSchema.safeParse(input);
  if (!v.success) return invalid(v.error);
  return run(v.data.claimId, (admin) =>
    told(
      admin,
      markBonusPaid(v.data.claimId, admin.userId, {
        paidOn: v.data.paidOn,
        reference: v.data.reference,
      }),
      "scholarship bonus sent",
      (name, row) =>
        `Recorded the scholarship bonus of ${dollars(row.bonus_amount_cents)} sent to ${name}`
    )
  );
}
