"use server";

// ============================================================
// /tutor/payouts server actions.
//
// actionRequestPayout(method) — the only one the tutor calls.
//   1. Auth + Stripe-onboarded check
//   2. Find all eligible bookings (recap_email_sent=true,
//      payout_status='pending')
//   3. Sum gross amount + tutor_hours
//   4. Apply 2.5% application fee for instant; 0% for standard
//   5. Insert a payout_requests row
//   6. Claim the sessions still 'pending' (a concurrent request claims none and stops)
//   7. Stripe Transfer platform → connected account (gross)
//   8. Stripe Payout connected account → bank/card
//      (net amount; instant via debit card)
//   9. On success: bookings → payout_status='paid', payout_requests → 'paid'
//      On Stripe failure: bookings → payout_status='pending' rollback
//  10. Refresh tutor_earnings_summary
//
// Auth: tutor self-serve only.
// ============================================================

import { payStateOf } from "@/lib/tutor-pay/rules";
import { payNeedsApproval } from "@/lib/tutor-pay/setting";
import { revalidatePath } from "next/cache";
import { z } from "zod";
import { safeAuth } from "@/lib/auth/dev-auth";
import { viewingAs } from "@/lib/tutor-portal/viewing";
import { createAdminClient } from "@/lib/supabase/server";
import {
  transferToConnectedAccount,
  createPayoutFromConnectedAccount,
  fetchAccountStatus,
} from "@/lib/integrations/stripe/connect";
import { sendMail } from "@/lib/mail/send";
import { paid as paidMail } from "@/lib/mail/tutor";
import { appUrl } from "@/lib/reserve/notify";
import { alertOnce } from "@/lib/billing/alerts";
import * as Sentry from "@sentry/nextjs";

const APPLICATION_FEE_INSTANT = 0.025; // 2.5%
const APPLICATION_FEE_STANDARD = 0; // ACH is free to the tutor

export type PayoutMethod = "instant" | "standard";

export interface PayoutResult {
  ok: true;
  request_id: string;
  gross_amount: number;
  fee_amount: number;
  net_amount: number;
  total_hours: number;
  booking_count: number;
  method: PayoutMethod;
  arrival_estimate: string;
}

const methodSchema = z.enum(["instant", "standard"]);

export async function actionRequestPayout(input: PayoutMethod): Promise<PayoutResult> {
  const parsed = methodSchema.safeParse(input);
  if (!parsed.success) throw new Error("bad_method");
  const method = parsed.data;
  const { userId: clerkId } = await safeAuth();
  if (!clerkId) throw new Error("not_signed_in");
  // an admin only viewing as a tutor would be paid out from their own record: refused
  if (await viewingAs(clerkId)) throw new Error("viewing");

  const supabase = createAdminClient();

  // 1. Caller + Stripe onboarded check
  const { data: caller } = await supabase
    .from("users")
    .select(
      "id, role, email, first_name, last_name, stripe_connect_account_id, stripe_payouts_enabled"
    )
    .eq("clerk_id", clerkId)
    .maybeSingle();
  if (!caller) throw new Error("user_not_found");
  if (caller.role !== "tutor" && caller.role !== "admin") throw new Error("forbidden");
  if (!caller.stripe_connect_account_id) throw new Error("not_onboarded");
  if (!caller.stripe_payouts_enabled) throw new Error("payouts_not_enabled");

  // For instant payouts, double-check the capability is live (cached
  // flag may be out of date if the tutor just added a debit card).
  if (method === "instant") {
    const status = await fetchAccountStatus(caller.stripe_connect_account_id as string);
    if (!status.instant_payouts_active) {
      throw new Error("instant_not_available");
    }
  }

  // 2. Eligible SESSIONS (per-session pay — group sessions count once)
  //    With approval on, only the sessions the admin has approved, and none he has put on hold
  //    (src/lib/tutor-pay/rules.ts).
  const { data: pending } = await supabase
    .from("sessions")
    .select("id, payout_amount, tutor_hours, payout_status, pay_approved_at, pay_held_at")
    .eq("tutor_id", caller.id)
    // its status went out, or the student didn't come (src/lib/tutor-pay/missed.ts)
    .or("recap_email_sent.eq.true,status.eq.no_show")
    .eq("payout_status", "pending");
  const needsApproval = await payNeedsApproval();
  const eligible = (pending ?? []).filter((s) => payStateOf(s, needsApproval) === "approved");

  if (!eligible || eligible.length === 0) {
    throw new Error("no_eligible_sessions");
  }

  // 3. Sum
  const gross = round2(eligible.reduce((s, b) => s + Number(b.payout_amount ?? 0), 0));
  const totalHours = round2(eligible.reduce((s, b) => s + Number(b.tutor_hours ?? 0), 0));
  if (gross <= 0) throw new Error("zero_amount");

  // 4. Fees
  const feeRate = method === "instant" ? APPLICATION_FEE_INSTANT : APPLICATION_FEE_STANDARD;
  const fee = round2(gross * feeRate);
  const net = round2(gross - fee);

  // 5. Create the payout_requests row up-front so we have an id to
  //    reference even if Stripe calls fail mid-flow.
  const sessionIds = eligible.map((s) => s.id as string);
  const { data: requestRow, error: insErr } = await supabase
    .from("payout_requests")
    .insert({
      tutor_user_id: caller.id,
      total_amount: gross,
      total_hours: totalHours,
      booking_ids: [], // legacy column kept; not used post-sessions migration
      session_ids: sessionIds, // canonical going forward
      payout_method: method,
      payment_method: "stripe",
      application_fee_amount: fee,
      net_amount: net,
      status: "pending_approval", // bumped to 'paid' once Stripe completes
    })
    .select("id")
    .single();
  if (insErr || !requestRow) {
    throw new Error(`request_insert_failed: ${insErr?.message ?? "unknown"}`);
  }
  const requestId = requestRow.id as string;

  // 6. Claim the sessions: only those still 'pending' move to 'requested'. A second request at the
  //    same moment claims none of them (or fewer), so it stops here and moves no money.
  const { data: claimed } = await supabase
    .from("sessions")
    .update({ payout_status: "requested", payout_request_id: requestId })
    .in("id", sessionIds)
    .eq("payout_status", "pending")
    // a hold the admin placed a moment ago stops this request too
    .is("pay_held_at", null)
    .select("id");
  if ((claimed ?? []).length !== sessionIds.length) {
    await rollback(supabase, requestId, sessionIds, new Error("already being paid"));
    throw new Error("payout_in_progress");
  }

  // 7. Transfer platform → connected account (gross dollars).
  const transfer = () =>
    transferToConnectedAccount({
      amount: gross,
      connectedAccountId: caller.stripe_connect_account_id as string,
      description: `KarmanPrep tutor earnings: ${eligible.length} session${eligible.length === 1 ? "" : "s"}`,
      metadata: {
        request_id: requestId,
        tutor_user_id: caller.id as string,
      },
      idempotencyKey: `tutor-transfer-${requestId}`,
      // one request per try: stripe-node's own retries would hide a lost reply behind a later
      // answer (a plain 429 read as "refused" after Stripe made the transfer). This code's single
      // retry below is the only one.
      maxNetworkRetries: 0,
    });
  let transferId: string;
  try {
    transferId = await transfer();
  } catch (first) {
    // Stripe answered and refused: nothing was made, so the sessions can be requested again
    if (stripeRefused(first)) {
      await rollback(supabase, requestId, sessionIds, first);
      throw new Error(`transfer_failed: ${errMessage(first)}`);
    }
    // a timeout or dropped connection may hide a transfer Stripe made: asked again with the same
    // key, Stripe answers with that transfer instead of making a second
    try {
      transferId = await transfer();
    } catch (err) {
      // once the first try was unclear, any answer to the second is unclear too: a refusal now
      // (too many requests, a key still in use) says nothing about whether the first went through.
      // The sessions stay claimed by this request, so no new request can pay them a second time.
      // Nothing settles it by itself yet: the founder is told what to look up in Stripe.
      await supabase
        .from("payout_requests")
        .update({ status: "failed", notes: `transfer_unclear: ${errMessage(err)}` })
        .eq("id", requestId);
      await reportUnclearTransfer({
        requestId,
        idempotencyKey: `tutor-transfer-${requestId}`,
        gross,
        tutor: [caller.first_name, caller.last_name].filter(Boolean).join(" ") || caller.email,
        connectedAccountId: caller.stripe_connect_account_id as string,
        first,
        err,
      });
      throw new Error(`transfer_unclear: ${errMessage(err)}`);
    }
  }

  // 8. Payout from connected account → bank or debit card (net dollars). An instant payout's fee is
  //    taken by Stripe, not here: its payout API has no fee field (read 2026-12-23), so the founder
  //    sets 2.5% in Stripe's Dashboard (Connect, Platform pricing, Instant payouts). Until he does,
  //    the 2.5% stays in the tutor's Stripe balance. `net` leaves room for it.
  let payoutId: string;
  try {
    payoutId = await createPayoutFromConnectedAccount({
      amount: net,
      connectedAccountId: caller.stripe_connect_account_id as string,
      method,
      description: `KarmanPrep payout: ${eligible.length} session${eligible.length === 1 ? "" : "s"}`,
      metadata: {
        request_id: requestId,
        platform: "karmanprep",
      },
      idempotencyKey: `tutor-payout-${requestId}`,
    });
  } catch (err) {
    // The transfer already moved money to the connected account.
    // Don't roll back the bookings — the money is in their Stripe
    // balance. Mark the request as 'failed' for admin to investigate.
    await supabase
      .from("payout_requests")
      .update({
        status: "failed",
        notes: `payout_failed: ${errMessage(err)} (transfer_id=${transferId})`,
        stripe_transfer_id: transferId,
      })
      .eq("id", requestId);
    await supabase
      .from("sessions")
      .update({ payout_status: "approved" }) // money's at Stripe but not yet in tutor's hand
      .in("id", sessionIds);
    await alertOnce(`payout-failed:${requestId}`, "payout-failed", {
      subject: `A tutor payout of $${net.toFixed(2)} didn't reach the bank`,
      lines: [
        `Karman sent ${[caller.first_name, caller.last_name].filter(Boolean).join(" ") || caller.email} $${gross.toFixed(2)}, and it is in their Stripe balance. Stripe did not send it on to their bank.`,
        "The tutor can't ask for it again, so nothing is paid twice.",
        `In Stripe, Connect: open ${caller.stripe_connect_account_id}, check the bank account, and pay out $${net.toFixed(2)} from the balance. Then mark request ${requestId} and its sessions paid.`,
        `Stripe's answer: ${errMessage(err)}.`,
      ],
    });
    throw new Error(`payout_failed: ${errMessage(err)}`);
  }

  // 9. Mark everything paid. (Stripe webhook will also confirm
  //    asynchronously via payout.paid; this just keeps UI snappy.)
  const now = new Date().toISOString();
  await supabase
    .from("payout_requests")
    .update({
      status: "paid",
      stripe_transfer_id: transferId,
      stripe_payout_id: payoutId,
      approved_at: now,
      paid_at: now,
    })
    .eq("id", requestId);
  await supabase.from("sessions").update({ payout_status: "paid" }).in("id", sessionIds);

  // 10. Refresh earnings view
  try {
    await supabase.rpc("refresh_tutor_earnings_summary");
  } catch (err) {
    console.warn("[payouts] earnings refresh failed (non-fatal):", err);
  }

  // Notify tutor by email (nice-to-have, not blocking)
  try {
    await sendMail(
      caller.email!,
      paidMail({
        net: `$${net.toFixed(2)}`,
        gross: `$${gross.toFixed(2)}`,
        fee: method === "instant" ? `$${fee.toFixed(2)}` : null,
        sessions: eligible.length,
        hours: totalHours.toFixed(2).replace(/\.?0+$/, ""),
        arrives:
          method === "instant"
            ? "On your debit card within 30 minutes"
            : "In your bank in 1 to 2 business days",
        url: `${appUrl()}/tutor/earnings`,
      })
    );
  } catch (err) {
    console.warn("[payouts] notification email failed (non-fatal):", err);
  }

  revalidatePath("/tutor/earnings");
  revalidatePath("/tutor/payouts");

  return {
    ok: true,
    request_id: requestId,
    gross_amount: gross,
    fee_amount: fee,
    net_amount: net,
    total_hours: totalHours,
    booking_count: eligible.length,
    method,
    arrival_estimate: method === "instant" ? "within 30 minutes" : "in 1 to 2 business days",
  };
}

// ──────────────────────────────────────────────────────────
// Helpers
// ──────────────────────────────────────────────────────────
/** Stripe answered and refused the request, so nothing was made (a bad request, a missing
 *  permission, too many requests). A timeout, a dropped connection or a Stripe server error leaves
 *  it unknown. */
function stripeRefused(err: unknown): boolean {
  const type = (err as { type?: unknown } | null)?.type;
  return (
    typeof type === "string" &&
    [
      "StripeCardError",
      "StripeInvalidRequestError",
      "StripePermissionError",
      "StripeAuthenticationError",
      "StripeRateLimitError",
    ].includes(type)
  );
}

/** A transfer whose result is still unknown after asking twice: the founder hears of it by email
 *  (once per request) and Sentry records it, with what is needed to look it up in Stripe. Never
 *  throws: the tutor's request has already been answered. */
async function reportUnclearTransfer(t: {
  requestId: string;
  idempotencyKey: string;
  gross: number;
  tutor: string | null;
  connectedAccountId: string;
  first: unknown;
  err: unknown;
}) {
  Sentry.captureMessage("tutor transfer result unclear", {
    level: "error",
    tags: { area: "tutor-payout" },
    extra: {
      requestId: t.requestId,
      idempotencyKey: t.idempotencyKey,
      amount: t.gross,
      connectedAccountId: t.connectedAccountId,
      first: errMessage(t.first),
      second: errMessage(t.err),
    },
  });
  await alertOnce(`payout-unclear:${t.requestId}`, "payout-unclear", {
    subject: `CHECK STRIPE: a tutor payout of $${t.gross.toFixed(2)} may or may not have gone out`,
    lines: [
      `Stripe did not answer clearly when Karman sent ${t.tutor ?? "a tutor"} $${t.gross.toFixed(2)}.`,
      "The sessions stay held so they cannot be paid twice. The tutor sees the payout as sending.",
      `In Stripe, Connect: look for a transfer to ${t.connectedAccountId} with metadata request_id ${t.requestId} (idempotency key ${t.idempotencyKey}).`,
      "If it is there, the money went out: pay it out from the tutor's balance and mark the request paid.",
      "If it is not there, nothing moved: put the request's sessions back to pending so the tutor can request again.",
      `First error: ${errMessage(t.first)}. Second error: ${errMessage(t.err)}.`,
    ],
  });
}

async function rollback(
  supabase: ReturnType<typeof createAdminClient>,
  requestId: string,
  sessionIds: string[],
  err: unknown
) {
  await supabase
    .from("payout_requests")
    .update({
      status: "cancelled",
      cancelled_at: new Date().toISOString(),
      notes: `rolled back: ${errMessage(err)}`,
    })
    .eq("id", requestId);
  // only the sessions this request claimed go back; another request's claim is left alone
  await supabase
    .from("sessions")
    .update({ payout_status: "pending", payout_request_id: null })
    .in("id", sessionIds)
    .eq("payout_request_id", requestId);
}

function errMessage(err: unknown): string {
  return err instanceof Error ? err.message : String(err);
}

function round2(n: number): number {
  return Math.round(n * 100) / 100;
}

/** What a payout refusal is, without its details: a production build hides a thrown server error's
 *  message from the browser, so Pay could never say "Set up payouts in Account first". The Pay
 *  button calls this, which answers with the reason's code instead of throwing. */
export async function actionPayOut(
  input: PayoutMethod
): Promise<{ ok: true; value: PayoutResult } | { ok: false; code: string }> {
  try {
    return { ok: true, value: await actionRequestPayout(input) };
  } catch (err) {
    const code = errMessage(err).split(":")[0];
    // only this file's own refusal codes go back; any other error's text stays on the server
    return { ok: false, code: REFUSALS.has(code) ? code : "" };
  }
}

/** Every code actionRequestPayout refuses with (the part before any ":" detail). */
const REFUSALS = new Set([
  "bad_method",
  "viewing",
  "not_signed_in",
  "user_not_found",
  "forbidden",
  "not_onboarded",
  "payouts_not_enabled",
  "instant_not_available",
  "no_eligible_sessions",
  "zero_amount",
  "request_insert_failed",
  "payout_in_progress",
  "transfer_failed",
  "transfer_unclear",
  "payout_failed",
]);
