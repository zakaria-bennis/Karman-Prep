// ============================================================
// POST /api/stripe/webhook
// Keeps `subscriptions` (Pro, Tutor affiliate) and
// `plan_grants` (Cohort, Private 10, Private 20) in step with Stripe.
// Must be a raw body handler — no JSON.parse middleware.
//
// Every write is idempotent (keyed on the Stripe subscription,
// checkout session or refund id), and any failure returns 500 so
// Stripe retries the event.
// ============================================================

import { sendFinishEmail } from "@/lib/checkout/guest";
import { reservationExpired, settleReservation } from "@/lib/reserve/service";
import { NextResponse } from "next/server";
import { stripe } from "@/lib/integrations/stripe/client";
import { scheduleCohortInstallments } from "@/lib/integrations/stripe/installment-schedule";
import { onInstallmentsChange } from "@/lib/billing/installments-ended";
import { withWebhookInstrumentation } from "@/lib/observability/webhook";
import { chargeMetadataSchema, purchaseMetadataSchema } from "@/lib/integrations/stripe/schemas";
import {
  endedAt,
  hasNoRowByDesign,
  subscriptionRow,
} from "@/lib/integrations/stripe/subscription-row";
import { createAdminClient } from "@/lib/supabase/server";
import { tellBought } from "@/lib/billing/bought";
import { welcomeStudent } from "@/lib/billing/welcome";
import { alertSecondPro, endSecondTrial } from "@/lib/billing/two-pro";
import { oneTrialPerCard } from "@/lib/billing/one-trial";
import { endYearPlan } from "@/lib/billing/year-plan";
import { settleTermChange } from "@/lib/portal/next-term";
import { onProCanceled } from "@/lib/billing/renewals";
import { LIVE_SUBSCRIPTION_STATUSES } from "@/lib/billing/subscription-pick";
import { onDispute } from "@/lib/billing/disputes";
import { alertGivenBack, moneyWentBack } from "@/lib/billing/given-back";
import { recordPurchaseGrant } from "@/lib/plans";
import { lostTheSeat, seatPaidAlready, tellSeatPaidTwice } from "@/lib/checkout/cohort-twice";
import { keepDeposit } from "@/lib/plans/cohort-deposits";
import {
  alertCohortOverPrivate,
  endPlanOrAlert,
  replacesRenewing,
  holdsCohort,
} from "@/lib/checkout/package-rules";
import { alertCohortPackage } from "@/lib/checkout/plan-pay";
import { recordHoursPayment } from "@/lib/schedule/hours";
import { HOURS_KIND } from "@/lib/schedule/hours-shared";
import { trackServer } from "@/lib/analytics/server";
import {
  alertCheckoutSale,
  onBankPaymentFailed,
  onInstallmentInvoice,
  onRefund,
  onSchoolSubscription,
  onUpcomingInvoice,
} from "@/lib/billing/stripe-events";
import { planEnded } from "@/lib/mail/billing";
import { PRO_GUARANTEE } from "@/lib/marketing/offer";
import Stripe from "stripe";
import * as Sentry from "@sentry/nextjs";

/** Verifies the Stripe signature and returns the parsed event */
async function parseWebhookEvent(req: Request): Promise<Stripe.Event> {
  const body = await req.text();
  const sig = req.headers.get("stripe-signature");

  if (!sig) throw new Error("Missing stripe-signature header");
  // closed when the secret is not set: a signature is never checked against an empty key
  const secret = process.env.STRIPE_WEBHOOK_SECRET;
  if (!secret) throw new Error("STRIPE_WEBHOOK_SECRET is not set");

  // constructEventAsync uses Web Crypto under the hood — required on
  // Cloudflare Workers (no Node crypto module). Works in Node too.
  return stripe.webhooks.constructEventAsync(body, sig, secret);
}

export const POST = withWebhookInstrumentation(
  "stripe",
  async (req: Request) => {
    let event: Stripe.Event;

    try {
      event = await parseWebhookEvent(req);
    } catch (err) {
      console.error("[webhook] Signature verification failed:", err);
      return NextResponse.json({ error: "Invalid signature" }, { status: 400 });
    }

    const supabase = createAdminClient();

    try {
      switch (event.type) {
        // ---- Renewing plan started or changed (renewal, plan switch, past due) ----
        case "customer.subscription.created":
        case "customer.subscription.updated": {
          const sent = event.data.object as Stripe.Subscription;
          // A school's yearly renewal: its seats' Pro follows it (billing/stripe-events.ts)
          if (await onSchoolSubscription(sent)) break;
          // The Cohort's installments, canceled or set to end early, or the cancel undone: the
          // founder is told and access pauses when the paid time runs out (installments-ended.ts)
          if (await onInstallmentsChange(sent.id)) break;
          // Stripe's plan as it is now, not as this event saw it: events arrive out of order, and a
          // late older one must never put a newer plan back to an older one (review of PR 406, 2026-12-17)
          let sub: Stripe.Subscription = await stripe.subscriptions.retrieve(sent.id);
          let parsed = subscriptionRow(sub);
          // No retry helps a subscription made outside our flow: acknowledge it.
          if (!parsed) break;

          // Canceled is final in Stripe: a late or retried created/updated never brings an ended
          // plan back. One read of the saved row's status (the deleted case below saves one even
          // when the plan had none), skipped when the event itself says canceled.
          if (sub.status !== "canceled") {
            const { data: stored, error: readError } = await supabase
              .from("subscriptions")
              .select("status")
              .eq("stripe_subscription_id", sub.id)
              .maybeSingle();
            if (readError) throw readError;
            if (stored?.status === "canceled") {
              console.log(`[webhook] ${event.type} for ended subscription ${sub.id} ignored`);
              break;
            }
          }

          // a second Pro for a student who has one, still free: it ends before it takes anything, and its own
          // `deleted` event saves it (billing/two-pro.ts)
          if (
            parsed.row.plan_id === PRO_GUARANTEE.planId &&
            (await endSecondTrial(parsed.userId, sub))
          )
            break;

          // a card has one free trial: one that had it before pays now (billing/one-trial.ts), and the plan
          // is saved as it then stands
          sub = await oneTrialPerCard(sub);
          parsed = subscriptionRow(sub) ?? parsed;

          // Upsert on both events: Stripe may deliver `updated` before `created`.
          const { data: saved, error: saveError } = await supabase
            .from("subscriptions")
            .upsert(parsed.row, { onConflict: "stripe_subscription_id" })
            .select("id")
            .single();
          if (saveError) throw saveError;
          if (!saved) throw new Error("Subscription was not persisted");

          // The subscription became live (now, or after a delayed payment). A free trial is not a payment:
          // "paid" is counted when a trial ends in a plan, or at once when there was no trial.
          const before = (event.data.previous_attributes as { status?: string } | undefined)
            ?.status;
          const becameLive = event.type === "customer.subscription.created" || !!before;
          if (becameLive && ["active", "trialing"].includes(sub.status)) {
            // a late card put right (past_due before) paid already
            if (before !== "past_due")
              await trackServer(
                sub.status === "trialing" ? "trial_started" : "paid",
                parsed.userId,
                { plan: parsed.row.plan_id }
              );
            // A tutor's plan is not a student's: no student welcome for it. The tutor's code and
            // link are on /tutor, where /tutors/welcome sends them after paying.
            if (parsed.row.plan_id !== "tutor-affiliate")
              await welcomeStudent(parsed.userId, sub.id);
          }
          await onProCanceled(
            sub,
            event.data.previous_attributes as Partial<Stripe.Subscription> | undefined
          );
          // the 12-month plan is one payment: it ends with its 12 months. After the save, so a refusal
          // from Stripe (it throws, and this event comes again) never holds up the plan itself; the end
          // is saved by the `updated` event this change sends
          await settleTermChange(sub, parsed.row.billing_term);
          await endYearPlan(sub, parsed.row.billing_term);
          // a student and a parent can each pay for the same Pro. Two begun in the same second each found no
          // other above, so it is asked again now both are saved; of two paid ones the founder is told. Last, so an
          // alert that cannot be sent (it throws, and this event comes again) holds up nothing above
          if (
            parsed.row.plan_id === PRO_GUARANTEE.planId &&
            LIVE_SUBSCRIPTION_STATUSES.has(sub.status) &&
            !(await endSecondTrial(parsed.userId, sub))
          )
            await alertSecondPro(parsed.userId, sub.id);
          break;
        }

        // ---- Renewing plan ended ----
        case "customer.subscription.deleted": {
          const sub = event.data.object as Stripe.Subscription;
          if (await onSchoolSubscription(sub)) break;
          // the Cohort's installments ended: early (before every installment was paid) pauses
          // access and tells the founder; after the last one, nothing changes
          if (await onInstallmentsChange(sub.id)) break;
          // No row is not an error: a Cohort installment schedule or an unclaimed guest plan never
          // has one, and a 500 would make Stripe retry for days. Any other miss is logged once.
          const { data: saved, error: saveError } = await supabase
            .from("subscriptions")
            .update({ status: "canceled", canceled_at: endedAt(sub) })
            .eq("stripe_subscription_id", sub.id)
            .select("id, user_id, plan_id")
            .maybeSingle();
          if (saveError) throw saveError;
          // a Pro plan that ends inside its guarantee's 90 days is a gap, marked now
          if (saved?.plan_id === PRO_GUARANTEE.planId && saved.user_id) {
            const { markProLapse } = await import("@/lib/pro-guarantee/store");
            await markProLapse(saved.user_id);
          }
          if (saved?.user_id && saved.plan_id) await planEnded(saved, sub.id);
          if (saved || hasNoRowByDesign(sub)) break;
          // Its created event never landed, or has not landed yet: save the plan as canceled so a
          // late one cannot start it again (the guard above), and tell Sentry, by Stripe id only.
          const ended = subscriptionRow({ ...sub, status: "canceled" });
          if (ended) {
            // dated when Stripe started it, so it never reads as the newest plan
            const createdAt = new Date(sub.created * 1000).toISOString();
            const { error: endError } = await supabase
              .from("subscriptions")
              .upsert(
                { ...ended.row, created_at: createdAt },
                { onConflict: "stripe_subscription_id" }
              );
            if (endError) throw endError;
          }
          const note = `[webhook] subscription ${sub.id} ended with no saved row`;
          console.warn(note);
          Sentry.captureMessage(note, "warning");
          break;
        }

        // ---- One payment (Cohort, Private 10, Private 20) ----
        // Renewing plans also complete a session; their subscription
        // events above do the work, so only `payment` sessions count here.
        case "checkout.session.completed":
        case "checkout.session.async_payment_succeeded": {
          const session = event.data.object as Stripe.Checkout.Session;
          // Paid before having an account, under the old rule (src/lib/checkout/guest.ts): the
          // buyer's account claims it on /checkout/done. The email carries that link in case the
          // tab was closed.
          if (session.metadata?.guest === "1") {
            if (session.payment_status !== "unpaid") await sendFinishEmail(session);
            break;
          }
          // Pro: the subscription events record it; the founder hears of the sale here,
          // by card at once, from a bank when the money arrives (founder, 2026-11-29)
          const bank = event.type === "checkout.session.async_payment_succeeded";
          // when a bank's money arrived: this event's time (a late alert is judged by it)
          const landedAt = bank ? event.created : undefined;
          if (session.mode !== "payment") {
            await alertCheckoutSale(session, bank, landedAt);
            break;
          }
          if (session.payment_status === "unpaid") {
            // A delayed payment method: async_payment_succeeded follows.
            console.log(`[webhook] checkout ${session.id} completed unpaid; waiting for payment`);
            break;
          }
          // A cohort seat reserved from the marketing site, before the student has an account
          // (src/lib/reserve): settled by its reservation, not by a user.
          if (session.metadata?.reservationId) {
            // settled, and its installments made, only while its payment stands (given-back.ts)
            if (await moneyWentBack(session.payment_intent)) {
              await alertGivenBack(session.id, "a reserved Cohort seat");
              break;
            }
            const outcome = await settleReservation(session, bank, landedAt);
            console.log(`[webhook] reservation ${session.metadata.reservationId}: ${outcome}`);
            // "already" too: the payment page marks the seat paid the moment the card goes through,
            // usually before this message arrives, and the schedule is made only here. Making it
            // twice is safe (one schedule per checkout, installment-schedule.ts).
            // never for a "duplicate": a second payment for a seat already paid makes no second
            // schedule; the founder is told to refund it (settleReservation)
            if (
              (outcome === "paid" || outcome === "already") &&
              session.metadata.term === "installments"
            ) {
              const scheduleId = await scheduleCohortInstallments(session);
              console.log(
                `[webhook] cohort instalments for ${session.id}: schedule ${scheduleId ?? "none, the class does not run"}`
              );
            }
            break;
          }
          const meta = purchaseMetadataSchema.safeParse(session.metadata);
          if (!meta.success) {
            console.warn(
              `[webhook] skipped checkout ${session.id}: bad metadata`,
              meta.error.issues
            );
            break;
          }
          const pack = meta.data.planId === "private-10" || meta.data.planId === "private-20";
          // granted only while its payment stands (given-back.ts); asked first, so the founder is
          // never told to refund one already refunded
          if (await moneyWentBack(session.payment_intent)) {
            await alertGivenBack(session.id, meta.data.planId);
            break;
          }
          // never hours on a Cohort seat (founder, 2026-12-02): the founder is told, to refund it
          if (pack && (await holdsCohort(meta.data.userId))) {
            await alertCohortPackage(session);
            break;
          }
          // a seat another payment already holds (two payment pages): it gives nothing, and goes back
          const seat = meta.data.planId === "cohort";
          if (seat && (await seatPaidAlready(meta.data.userId, session.id))) {
            await tellSeatPaidTwice(session, meta.data.userId);
            break;
          }
          // a package paid after its sale ended (a race at midnight Central, or a bank payment that
          // arrives late) is kept like any other and never refunded, and counts at once: hours never
          // end with an SAT (founder, 2026-12-17)
          // a Cohort seat's own terms first: when it opens (plans/cohort-opening.ts)
          await keepDeposit(session);
          await recordPurchaseGrant({
            userId: meta.data.userId,
            planId: meta.data.planId,
            checkoutSessionId: session.id,
          });
          if (seat && (await lostTheSeat(meta.data.userId, session.id))) {
            await tellSeatPaidTwice(session, meta.data.userId);
            break;
          }
          // The cohort's instalment plan: the deposit is in; schedule the three payments. First, so
          // nothing below can hold them up (review of PR 406, 2026-12-17).
          if (meta.data.planId === "cohort" && session.metadata?.term === "installments") {
            const scheduleId = await scheduleCohortInstallments(session);
            console.log(
              `[webhook] cohort instalments for ${session.id}: schedule ${scheduleId ?? "none, the class does not run"}`
            );
          }
          await trackServer("paid", meta.data.userId, { plan: meta.data.planId }); // funnel step
          await alertCheckoutSale(session, bank, landedAt);
          await tellBought(session, meta.data.planId, meta.data.userId);
          // Private and the Cohort include all of Pro: the renewing plan ends now that they are paid
          // (after a Cohort deposit, on the day its seat opens: pro-until-cohort.ts). A failure to
          // end it tells the founder and never blocks the steps above (endPlanOrAlert)
          if (replacesRenewing(meta.data.planId))
            await endPlanOrAlert(meta.data.userId, {
              id: session.id,
              created: session.created,
              planId: meta.data.planId,
              paymentIntent: session.payment_intent,
              customer: session.customer,
              buyerId: session.metadata?.buyerId ?? null,
            });
          // the Cohort on top of Private hours: the founder is told (package-rules.ts). Last, so a
          // failed read or email (it throws, and this event comes again) never holds up the steps
          // above, which are all safe to run twice
          if (meta.data.planId === "cohort")
            await alertCohortOverPrivate(meta.data.userId, session.id);
          break;
        }

        // ---- Extra tutoring hours bought from the Schedule tab (src/lib/schedule/hours.ts) ----
        case "payment_intent.succeeded": {
          const intent = event.data.object as Stripe.PaymentIntent;
          if (intent.metadata?.kind !== HOURS_KIND) break;
          const outcome = await recordHoursPayment(intent);
          console.log(`[webhook] tutoring hours ${intent.id}: ${outcome}`);
          break;
        }

        // ---- A bank payment that never arrived: the plan it opened is taken back ----
        case "checkout.session.async_payment_failed": {
          await onBankPaymentFailed(event.data.object as Stripe.Checkout.Session);
          break;
        }

        // ---- The cohort's installments: paid, or failed (Stripe retries, then the plan pauses) ----
        case "invoice.paid":
        case "invoice.payment_failed": {
          await onInstallmentInvoice(
            event.data.object as Stripe.Invoice,
            event.type === "invoice.paid"
          );
          break;
        }

        // ---- A renewal is coming: a school's seat count is brought up to date first ----
        case "invoice.upcoming": {
          // loaded only here, like the school tables in stripe-events.ts
          const { syncSchoolForInvoice } = await import("@/lib/school/seat-sync");
          await syncSchoolForInvoice(event.data.object as Stripe.Invoice);
          await onUpcomingInvoice(event.data.object as Stripe.Invoice);
          break;
        }

        // ---- A reservation's payment page ran out unpaid ----
        case "checkout.session.expired": {
          await reservationExpired(event.data.object as Stripe.Checkout.Session);
          break;
        }

        // ---- Refund issued ----
        // Powers the refund-rate KPI on /admin/money. Idempotent
        // via stripe_refund_id UNIQUE constraint — duplicate webhook
        // deliveries silently no-op.
        case "charge.refunded": {
          const charge = event.data.object as Stripe.Charge;
          // userId on charge metadata is optional — refunds for ad-hoc
          // charges (rare) may not carry it. Subscription resolves via
          // the subscription id below regardless.
          const userId = chargeMetadataSchema.safeParse(charge.metadata).data?.userId ?? null;
          const subscriptionId = (charge as unknown as { subscription?: string }).subscription;

          // Asked of Stripe: a charge no longer carries its refunds (Stripe API 2022-11-15). There can
          // be several, and one that failed or was called off sent no money back.
          const { data: refundsList } = await stripe.refunds.list({
            charge: charge.id,
            limit: 100,
          });
          for (const r of refundsList) {
            if (r.status === "failed" || r.status === "canceled") continue;
            // Resolve the parent subscription in our DB (if any).
            let subDbId: string | null = null;
            if (subscriptionId) {
              const { data, error } = await supabase
                .from("subscriptions")
                .select("id")
                .eq("stripe_subscription_id", subscriptionId)
                .maybeSingle();
              if (error) throw error;
              subDbId = (data as { id?: string } | null)?.id ?? null;
            }
            let userDbId: string | null = null;
            if (userId) {
              const { data, error } = await supabase
                .from("users")
                .select("id")
                .eq("clerk_id", userId)
                .maybeSingle();
              if (error) throw error;
              userDbId = (data as { id?: string } | null)?.id ?? null;
            }
            const { data: saved, error: saveError } = await supabase
              .from("refunds")
              .upsert(
                {
                  stripe_refund_id: r.id,
                  subscription_id: subDbId,
                  user_id: userDbId,
                  amount_cents: r.amount,
                  reason: r.reason ?? null,
                  issued_at: new Date(r.created * 1000).toISOString(),
                },
                { onConflict: "stripe_refund_id" }
              )
              .select("id")
              .single();
            if (saveError) throw saveError;
            if (!saved) throw new Error("Refund was not persisted");
          }
          // a full refund takes the plan back; the founder is told either way (billing/rules.ts)
          const was = event.data.previous_attributes as { amount_refunded?: number } | undefined;
          await onRefund(charge, was?.amount_refunded ?? 0);
          break;
        }

        // ---- A payment disputed at the payer's bank: opened, the money taken out, settled ----
        case "charge.dispute.created":
        case "charge.dispute.funds_withdrawn":
        case "charge.dispute.closed": {
          await onDispute(event.data.object as Stripe.Dispute);
          break;
        }

        default:
          console.log(`[webhook] Unhandled event type: ${event.type}`);
      }

      return NextResponse.json({ received: true });
    } catch (error) {
      console.error("[webhook] Handler error:", error);
      return NextResponse.json({ error: "Webhook handler failed" }, { status: 500 });
    }
  },
  { retryOnError: true }
);

// Note: Next.js App Router reads the raw body via req.text() — no extra config needed.
