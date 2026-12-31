// A renewing plan's own news (Pro, a tutor's plan, a school's year): a payment that failed or then went through, and
// a Pro that was canceled. The founder is told, and whoever pays. Safe to run twice: every alert and email has a
// key of its own. Server only.
import type Stripe from "stripe";
import { ENDS_WITH_COHORT } from "@/lib/checkout/renewing";
import { subscriptionRow } from "@/lib/integrations/stripe/subscription-row";
import { renewalDeclined } from "@/lib/mail/billing";
import { day } from "@/lib/mail/money-kit";
import { canceledTold, schoolDeclined } from "@/lib/mail/plan-told";
import { PRO_PLAN, TUTOR_AFFILIATE_PLAN } from "@/lib/marketing/offer";
import { yearPlanRunning } from "@/lib/portal/billing-model";
import { createAdminClient } from "@/lib/supabase/server";
import { money, type Buyer } from "./alert-text";
import { alertOnce, buyerOf } from "./alerts";
import { planCanceledText, renewalFailedText, renewalPaidText } from "./renewal-text";
import { parentOf, planLabel } from "./stripe-events";

const idOf = (x: string | { id: string } | null | undefined) =>
  typeof x === "string" ? x : (x?.id ?? null);

interface Payment {
  what: string;
  buyer: Buyer;
  student: string | null;
  effect: string;
  school?: { id: string; name: string };
}

/** Who pays for a student's Pro, and the student when that is someone else. */
async function payerOfPro(clerkId: string, customerId: string | null, subscriptionId: string) {
  const student = await buyerOf(clerkId);
  const parent = await parentOf(clerkId, { customerId, subscriptionId });
  return parent
    ? {
        buyer: { name: null, email: parent, phone: null, role: "parent" } satisfies Buyer,
        student: student.name ?? "a student",
      }
    : { buyer: student, student: null };
}

async function paymentOf(invoice: Stripe.Invoice, subId: string): Promise<Payment | null> {
  const db = createAdminClient();
  const schoolId = invoice.parent?.subscription_details?.metadata?.school_id;
  if (schoolId) {
    // the school tables are not in the generated types, and are loaded only here (as in stripe-events.ts)
    const { untypedAdmin } = await import("@/lib/school/db");
    const { data, error } = await untypedAdmin()
      .from("schools")
      .select("id, name, contact_name, contact_email")
      .eq("id", schoolId)
      .maybeSingle();
    if (error) throw error;
    if (!data) return null;
    return {
      what: `${data.name}, a year of Karman for schools`,
      buyer: { name: data.contact_name, email: data.contact_email, phone: null, role: null },
      student: null,
      effect: "Its students keep Pro while Stripe still tries.",
      school: { id: data.id, name: data.name },
    };
  }
  const { data: sub, error } = await db
    .from("subscriptions")
    .select("user_id, plan_id, billing_term, stripe_customer_id")
    .eq("stripe_subscription_id", subId)
    .maybeSingle();
  if (error) throw error;
  if (!sub) return null;
  if (sub.plan_id === TUTOR_AFFILIATE_PLAN.id)
    return {
      what: "a tutor's plan",
      buyer: await buyerOf(sub.user_id),
      student: null,
      effect: "Their students keep Pro for a few days, then lose it until it is paid.",
    };
  if (sub.plan_id !== PRO_PLAN.id) return null;
  return {
    what: planLabel(sub.plan_id, sub.billing_term),
    ...(await payerOfPro(sub.user_id, sub.stripe_customer_id, subId)),
    effect: "Pro is paused until it is paid.",
  };
}

/** An invoice of a renewing plan that is not a Cohort's installments. A first payment is declined on the payment
 *  page itself, so nobody is told of it. */
export async function onRenewalInvoice(invoice: Stripe.Invoice, subId: string, paid: boolean) {
  if (invoice.billing_reason === "subscription_create") return;
  // paid at the first try: nothing had failed
  if (paid && (invoice.attempt_count ?? 0) < 2) return;
  if (!paid) await renewalDeclined(invoice, subId);
  try {
    const p = await paymentOf(invoice, subId);
    if (!p) return;
    if (paid) {
      const text = renewalPaidText({ ...p, amount: money(invoice.amount_paid) });
      return await alertOnce(`renewal-paid:${invoice.id}`, "renewal-paid", text);
    }
    if (p.school) await schoolDeclined(invoice, p.school);
    const retryOn = invoice.next_payment_attempt ? day(invoice.next_payment_attempt) : null;
    await alertOnce(
      `renewal-failed:${invoice.id}:${retryOn ? "retry" : "last"}`,
      "renewal-failed",
      renewalFailedText({ ...p, amount: money(invoice.amount_due), retryOn, subscription: subId })
    );
  } catch (e) {
    console.error("[billing] a failed renewal was not told", e);
  }
}

const REASONS: Record<string, string> = {
  unused: "not using it, or the SAT is done",
  too_expensive: "it costs too much",
  missing_features: "something was missing",
  switched_service: "using something else",
  too_complex: "hard to use",
  customer_service: "customer service",
  low_quality: "the quality",
  other: "something else",
};

/** Pro was just set to end by whoever pays for it: on Karman's billing page or on Stripe's. Not the end Karman sets
 *  itself: with a Cohort seat, or at the close of a 12-month plan. `before`: what the event says changed. */
export async function onProCanceled(
  sub: Stripe.Subscription,
  before: Partial<Stripe.Subscription> | undefined
) {
  try {
    if (!before || !("cancel_at_period_end" in before || "cancel_at" in before)) return;
    if (before.cancel_at_period_end || (before.cancel_at && !sub.cancel_at_period_end)) return;
    const saved = subscriptionRow(sub);
    if (!saved || saved.row.plan_id !== PRO_PLAN.id || sub.status === "canceled") return;
    if (sub.metadata?.[ENDS_WITH_COHORT] || yearPlanRunning(saved.row)) return;
    const endsAt = sub.cancel_at ?? sub.items?.data?.[0]?.current_period_end;
    if (!(sub.cancel_at_period_end || sub.cancel_at) || !endsAt) return;
    const customer = idOf(sub.customer);
    const canceledAt = sub.canceled_at ?? endsAt;
    await canceledTold({ id: sub.id, customer, canceledAt }, saved.userId, endsAt);
    const why = sub.cancellation_details;
    await alertOnce(
      `plan-canceled:${sub.id}:${canceledAt}`,
      "plan-canceled",
      planCanceledText({
        what: planLabel(PRO_PLAN.id, saved.row.billing_term),
        ...(await payerOfPro(saved.userId, customer, sub.id)),
        endsOn: day(endsAt),
        reason: why?.feedback ? (REASONS[why.feedback] ?? null) : null,
        note: why?.comment ?? null,
      })
    );
  } catch (e) {
    console.error("[billing] a canceled plan was not told", e);
  }
}
