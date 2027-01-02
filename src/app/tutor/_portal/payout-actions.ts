"use server";

// ============================================================
// /tutor/payouts server actions.
//
// actionRequestPayout(method) — the only one the tutor calls.
//   1. Auth + Stripe-onboarded check
//   2. Find all eligible sessions (OWED below,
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
import { onSchoolStaff } from "@/lib/tutor-pay/school-staff";
import { payNeedsApproval } from "@/lib/tutor-pay/setting";
import { revalidatePath } from "next/cache";
import { z } from "zod";
import { safeAuth } from "@/lib/auth/dev-auth";
import { viewingAs } from "@/lib/tutor-portal/viewing";
import { createAdminClient } from "@/lib/supabase/server";
import { readAll } from "@/lib/db/read-all";
import { twice } from "@/lib/db/twice";
import {
  transferToConnectedAccount,
  createPayoutFromConnectedAccount,
  fetchAccountStatus,
} from "@/lib/integrations/stripe/connect";
import { sendMail } from "@/lib/mail/send";
import { paid as paidMail } from "@/lib/mail/tutor";
import { appUrl } from "@/lib/reserve/notify";
import { alertOnce } from "@/lib/billing/alerts";
import { tellPayoutFailed, tellPayoutUnclear } from "@/lib/tutor-pay/payout-told";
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
  const { data: caller, error: callerError } = await supabase
    .from("users")
    .select(
      "id, role, email, first_name, last_name, stripe_connect_account_id, stripe_payouts_enabled"
    )
    .eq("clerk_id", clerkId)
    .maybeSingle();
  if (callerError) throw callerError;
  if (!caller) throw new Error("user_not_found");
  if (caller.role !== "tutor" && caller.role !== "admin") throw new Error("forbidden");
  if (await onSchoolStaff(caller.id)) throw new Error("school_staff");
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
  const pending = await readAll((from, to) =>
    supabase
      .from("sessions")
      .select("id, status, payout_amount, tutor_hours, payout_status, pay_approved_at, pay_held_at")
      .eq("tutor_id", caller.id)
      .or(OWED)
      .eq("payout_status", "pending")
      .order("id")
      .range(from, to)
  );
  const needsApproval = await payNeedsApproval();
  const approved = pending.filter((s) => payStateOf(s, needsApproval) === "approved");
  if (approved.length === 0) {
    throw new Error("no_eligible_sessions");
  }
  // one whose amount was never written waits: it would be marked paid with nothing sent for it
  const eligible = approved.filter((s) => s.payout_amount !== null);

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
  const tutor =
    [caller.first_name, caller.last_name].filter(Boolean).join(" ") || caller.email || "a tutor";

  // 6. Claim the sessions: only those still 'pending' move to 'requested'. A second request at the
  //    same moment claims none of them (or fewer), so it stops here and moves no money. They are named
  //    by what they are and not by their ids: the database refuses an address with more than about 200
  //    ids. From here on they are this request's own, found by its id.
  const open = supabase
    .from("sessions")
    .update({ payout_status: "requested", payout_request_id: requestId })
    .eq("tutor_id", caller.id)
    .or(OWED)
    .eq("payout_status", "pending")
    .neq("status", "cancelled")
    .not("payout_amount", "is", null)
    // a hold the admin placed a moment ago stops this request too
    .is("pay_held_at", null);
  const { data: claimed, error: claimError } = await (
    needsApproval ? open.not("pay_approved_at", "is", null) : open
  ).select("id, payout_amount");
  // exactly the sessions that were added up, at the same amounts
  const same =
    claimed?.length === sessionIds.length &&
    claimed.every((s) => sessionIds.includes(s.id as string)) &&
    round2(claimed.reduce((s, b) => s + Number(b.payout_amount ?? 0), 0)) === gross;
  if (claimError || !same) {
    const why = claimError ?? new Error("already being paid");
    // an answer that was lost may hide a claim that was made; else only what was claimed was going out
    const going = claimed ? claimed.map((s) => s.id as string) : sessionIds;
    await rollback(supabase, { requestId, tutor, tutorId: caller.id, sessionIds: going }, why);
    throw new Error(claimError ? `claim_failed: ${claimError.message}` : "payout_in_progress");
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
      await rollback(supabase, { requestId, tutor, tutorId: caller.id, sessionIds }, first);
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
      await notKept(() =>
        supabase
          .from("payout_requests")
          .update({ status: "failed", notes: `transfer_unclear: ${errMessage(err)}` })
          .eq("id", requestId)
      );
      await reportUnclearTransfer({
        requestId,
        idempotencyKey: `tutor-transfer-${requestId}`,
        gross,
        tutor,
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
  const payout = () =>
    createPayoutFromConnectedAccount({
      amount: net,
      connectedAccountId: caller.stripe_connect_account_id as string,
      method,
      description: `KarmanPrep payout: ${eligible.length} session${eligible.length === 1 ? "" : "s"}`,
      metadata: {
        request_id: requestId,
        platform: "karmanprep",
      },
      idempotencyKey: `tutor-payout-${requestId}`,
      // one request per try, as for the transfer
      maxNetworkRetries: 0,
    });
  let payoutId: string;
  let unclear = false;
  try {
    // asked again with the same key after a dropped connection, as for the transfer
    payoutId = await payout().catch((first) => {
      if (stripeRefused(first)) throw first;
      unclear = true;
      return payout();
    });
  } catch (err) {
    // The transfer already moved money to the connected account.
    // Don't roll back the bookings — the money is in their Stripe
    // balance. Mark the request as 'failed' for admin to investigate.
    // An unclear one may be on its way to the bank: the founder looks it up before he pays anything.
    const code = unclear ? "payout_unclear" : "payout_failed";
    await notKept(() =>
      supabase
        .from("payout_requests")
        .update({
          status: "failed",
          notes: `${code}: ${errMessage(err)} (transfer_id=${transferId})`,
          stripe_transfer_id: transferId,
        })
        .eq("id", requestId)
        .eq("status", "pending_approval")
    );
    // one that is not kept leaves them "requested": held all the same, and the founder is told below
    await notKept(() =>
      supabase
        .from("sessions")
        .update({ payout_status: "approved" }) // money's at Stripe but not yet in tutor's hand
        .eq("payout_request_id", requestId)
        .eq("payout_status", "requested")
    );
    const tell = unclear ? tellPayoutUnclear : tellPayoutFailed;
    await tell({
      requestId,
      tutor,
      account: caller.stripe_connect_account_id as string,
      gross,
      net,
      why: errMessage(err),
    });
    throw new Error(`${code}: ${errMessage(err)}`);
  }

  // 9. Mark everything paid. (Stripe webhook will also confirm
  //    asynchronously via payout.paid; this just keeps UI snappy.) Stripe's own news may have come
  //    first, and is not written over: only what is still on its way becomes paid.
  const now = new Date().toISOString();
  const lost = [
    await notKept(() =>
      supabase
        .from("payout_requests")
        .update({ stripe_transfer_id: transferId, stripe_payout_id: payoutId })
        .eq("id", requestId)
    ),
    await notKept(() =>
      supabase
        .from("payout_requests")
        .update({ status: "paid", approved_at: now, paid_at: now })
        .eq("id", requestId)
        .eq("status", "pending_approval")
    ),
    await notKept(() =>
      supabase
        .from("sessions")
        .update({ payout_status: "paid" })
        .eq("payout_request_id", requestId)
        .eq("payout_status", "requested")
    ),
  ].find((why) => why !== null);
  if (lost)
    await reportNotKept(requestId, lost, {
      subject: `A tutor payout of $${net.toFixed(2)} went out but was not written down`,
      lines: [
        `Karman sent ${tutor} $${gross.toFixed(2)} and Stripe is sending it to their bank (payout ${payoutId}).`,
        "Karman could not write that down, so the tutor may see it as sending. Don't pay it again.",
        `Mark request ${requestId} and its sessions paid.`,
      ],
    });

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
/** A session with pay: its status went out, the student didn't come (src/lib/tutor-pay/missed.ts), or it is a class
 *  or a workshop that was held (classes.ts and workshops.ts there). */
const OWED =
  "recap_email_sent.eq.true,status.eq.no_show,cohort_id.not.is.null,workshop_id.not.is.null";

/** A write that must not be lost, tried once more when it fails. Null when it was kept, or what went wrong. */
async function notKept(
  write: () => PromiseLike<{ error: { message: string } | null }>
): Promise<string | null> {
  try {
    await twice(async () => {
      const { error } = await write();
      if (error) throw new Error(error.message);
    });
    return null;
  } catch (err) {
    return errMessage(err);
  }
}

/** What the database did not take about a payout: the founder hears of it, and it leaves his Today once the
 *  request's sessions are settled (admin/portal/payment-alerts.ts). Never throws. */
async function reportNotKept(
  requestId: string,
  why: string,
  text: { subject: string; lines: string[] }
) {
  Sentry.captureMessage("tutor payout not written down", {
    level: "error",
    tags: { area: "tutor-payout" },
    extra: { requestId, why },
  });
  await alertOnce(`payout-unclear:${requestId}`, "payout-unclear", text);
}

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
  tutor: string;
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
      `Stripe did not answer clearly when Karman sent ${t.tutor} $${t.gross.toFixed(2)}.`,
      "The sessions stay held so they cannot be paid twice. The tutor sees the payout as sending.",
      `In Stripe, Connect: look for a transfer to ${t.connectedAccountId} with metadata request_id ${t.requestId} (idempotency key ${t.idempotencyKey}).`,
      "If it is there, the money went out: pay it out from the tutor's balance and mark the request paid.",
      "If it is not there, nothing moved: put the request's sessions back to pending so the tutor can request again.",
      `First error: ${errMessage(t.first)}. Second error: ${errMessage(t.err)}.`,
    ],
  });
}

/** No money moved: this request's sessions can be requested again. Another request's claim is left alone. One that
 *  was canceled, moved or not held meanwhile carries its hold already (tutor-pay/hold.ts), and waits on it. */
async function rollback(
  supabase: ReturnType<typeof createAdminClient>,
  {
    requestId,
    tutor,
    tutorId,
    sessionIds,
  }: { requestId: string; tutor: string; tutorId: string; sessionIds: string[] },
  err: unknown
) {
  const held = await notKept(() =>
    supabase
      .from("sessions")
      .update({ payout_status: "pending", payout_request_id: null })
      .eq("payout_request_id", requestId)
      .eq("payout_status", "requested")
  );
  await notKept(() =>
    supabase
      .from("payout_requests")
      .update({
        status: "cancelled",
        cancelled_at: new Date().toISOString(),
        notes: `rolled back: ${errMessage(err)}`,
      })
      .eq("id", requestId)
  );
  if (held)
    await reportNotKept(requestId, held, {
      subject: "A tutor payout stopped, and its sessions could not be freed",
      lines: [
        `${tutor} asked to be paid out, and it stopped before any money moved. Nothing was paid.`,
        "Their sessions are still held, so they can't ask for them again.",
        `Put the sessions of request ${requestId} back to pending. One that was canceled or moved meanwhile then waits on hold.`,
      ],
    });
  else await tellCameBack(supabase, { requestId, tutor, tutorId, sessionIds });
}

/** The admin was told that the pay of a canceled or moved session was being paid out: it came back. Never throws. */
async function tellCameBack(
  supabase: ReturnType<typeof createAdminClient>,
  r: { requestId: string; tutor: string; tutorId: string; sessionIds: string[] }
) {
  try {
    const held = await twice(async () => {
      const { data, error } = await supabase
        .from("sessions")
        .select("id, scheduled_start, payout_amount, pay_held_for")
        .eq("tutor_id", r.tutorId)
        .eq("payout_status", "pending")
        .in("pay_held_for", ["canceled", "moved"]);
      if (error) throw new Error(error.message);
      return (data ?? []).filter((s) => s.pay_held_for && r.sessionIds.includes(s.id));
    });
    if (held.length === 0) return;
    await alertOnce(`payout-back:${r.requestId}`, "pay-held", {
      subject: `Pay that was going out to ${r.tutor} came back, and is on hold`,
      lines: [
        "The payout stopped before any money moved.",
        ...held.map(
          (s) =>
            `The session of ${s.scheduled_start} was ${s.pay_held_for}: its pay of $${Number(s.payout_amount ?? 0).toFixed(2)} is on hold.`
        ),
        "If it was held after all, release it in Money, Tutor pay.",
      ],
    });
  } catch (e) {
    Sentry.captureMessage("pay that came back was not told", {
      level: "error",
      tags: { area: "tutor-payout" },
      extra: { requestId: r.requestId, why: errMessage(e) },
    });
  }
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
  "school_staff",
  "not_onboarded",
  "payouts_not_enabled",
  "instant_not_available",
  "no_eligible_sessions",
  "zero_amount",
  "request_insert_failed",
  "payout_in_progress",
  "claim_failed",
  "transfer_failed",
  "transfer_unclear",
  "payout_failed",
  "payout_unclear",
]);
