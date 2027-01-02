import "server-only";
/*
 * The emails about a payment, sent by the Stripe webhook at that moment, each behind its switch (switches.ts). To
 * whoever pays: a parent is written to as a parent, a student who pays for themselves as a student. None of them
 * ever fails the webhook, and none is worked out while its switch is off.
 */
import type Stripe from "stripe";
import { parentPayer } from "@/lib/checkout/parent-pay";
import { stripe } from "@/lib/integrations/stripe/client";
import { MARCH_PROGRAM, PRO_PLAN } from "@/lib/marketing/offer";
import { settingsHref } from "@/lib/portal/settings-rules";
import { PLAN_NAMES } from "@/lib/student/plan-gate";
import { appUrl } from "@/lib/reserve/notify";
import { untypedAdmin } from "@/lib/school/db";
import { money, type Buyer } from "@/lib/billing/alert-text";
import { ROUTES } from "@/components/site/routes";
import { neverBegan, TUTOR_GRACE_DAYS } from "@/lib/tutor-affiliate/rules";
import { payerOf } from "@/lib/billing/pro-payer";
import { proEnded } from "./family-news";
import { day, ifOn, name, one, userBy } from "./money-kit";
import * as parent from "./parent";
import { installmentSoon } from "./plan-news";
import { post } from "./post";
import * as student from "./student";
import type { MailId } from "./switches";
import * as tutor from "./tutor";

const COHORT = "Cohort";
const TUTOR_PLAN = "tutor-affiliate";
const PARENT_ACCOUNT = "/dashboard/parent?page=account";

/** The cohort's installments: who pays, and for whom. */
interface CohortPayer {
  userId: string | null;
  reservationId: string | null;
}
async function cohortStudent(plan: CohortPayer): Promise<string> {
  if (plan.userId) return name((await userBy(plan.userId))?.first_name);
  if (!plan.reservationId) return name(null);
  const seat = await one<{ student_first_name: string | null }>(
    untypedAdmin()
      .from("seat_reservations")
      .select("student_first_name")
      .eq("id", plan.reservationId)
      .maybeSingle()
  );
  return name(seat?.student_first_name);
}

/** One cohort installment was declined. `retry`: when Stripe tries again; null once the plan is paused. */
export const installmentDeclined = (
  invoice: Stripe.Invoice,
  plan: CohortPayer,
  buyer: Buyer,
  retry: string | null
) =>
  ifOn(["parent/card-failed", "student/card-failed"], async (on) => {
    const about = `invoice:${invoice.id}:${retry ? "retry" : "paused"}`;
    const amount = money(invoice.amount_due);
    // Stripe's own page for this payment: it takes a new card and needs no account
    const page = invoice.hosted_invoice_url;
    const again = retry && `on ${retry}`;
    if (buyer.role === "student") {
      if (!on.has("student/card-failed")) return;
      const url = page ?? `${appUrl()}${settingsHref("plan")}`;
      const mail = student.cardFailed({ plan: COHORT, amount, retry: again, url });
      await post({ id: "student/card-failed", about, userId: null, to: buyer.email, mail });
      return;
    }
    if (!on.has("parent/card-failed")) return;
    const mail = parent.cardFailed({
      student: await cohortStudent(plan),
      what: COHORT,
      amount,
      retry: again,
      url: page ?? `${appUrl()}${PARENT_ACCOUNT}`,
    });
    await post({ id: "parent/card-failed", about, userId: null, to: buyer.email, mail });
  });

/** The next cohort installment is a few days away (Stripe's invoice.upcoming, which has to be turned on there). */
export const installmentComing = (
  invoice: Stripe.Invoice,
  plan: CohortPayer,
  buyer: Buyer,
  subId: string
) =>
  ifOn(["parent/payment-coming", "student/payment-coming"], async (on) => {
    const at = invoice.next_payment_attempt ?? invoice.period_end;
    const alone = buyer.role === "student";
    const id = alone ? "student/payment-coming" : "parent/payment-coming";
    if (!at || !invoice.amount_due || !on.has(id)) return;
    const { data: paid } = await stripe.invoices.list({ subscription: subId, status: "paid" });
    const left = MARCH_PROGRAM.installments.count - paid.length - 1;
    const amount = money(invoice.amount_due);
    const facts = {
      what: COHORT,
      amount,
      day: day(at),
      left:
        left <= 0
          ? "Nothing. This is the last one"
          : left === 1
            ? `One more payment of ${amount}`
            : `${left} more payments of ${amount}`,
    };
    const mail = alone
      ? installmentSoon({ ...facts, url: `${appUrl()}${settingsHref("plan")}` })
      : parent.paymentComing({
          ...facts,
          student: await cohortStudent(plan),
          url: `${appUrl()}${PARENT_ACCOUNT}`,
        });
    await post({
      id,
      about: `sub:${subId}:${at}`,
      userId: null,
      to: buyer.email,
      mail,
    });
  });

const studentsOf = async (tutorUserId: string): Promise<number> => {
  const db = untypedAdmin();
  const mine = await one<{ id: string }>(
    db.from("tutor_affiliates").select("id").eq("tutor_user_id", tutorUserId).maybeSingle()
  );
  if (!mine) return 0;
  const { count, error } = await db
    .from("tutor_affiliate_redemptions")
    .select("id", { count: "exact", head: true })
    .eq("affiliate_id", mine.id)
    .is("removed_at", null);
  if (error) throw new Error(error.message);
  return count ?? 0;
};

/** A renewing plan's payment (Pro, or a tutor's) was declined and will be tried again. The last try has no email
 *  of its own: the plan ends then, and that one is sent. A first payment is declined on the payment page itself. */
export const renewalDeclined = (invoice: Stripe.Invoice, subId: string) =>
  ifOn(["student/card-failed", "parent/card-failed", "tutor/tutor-card-failed"], async (on) => {
    if (!invoice.next_payment_attempt || invoice.billing_reason === "subscription_create") return;
    const sub = await one<{
      user_id: string;
      plan_id: string;
      stripe_customer_id: string | null;
      created_at: string;
      trial_end: string | null;
    }>(
      untypedAdmin()
        .from("subscriptions")
        .select("user_id, plan_id, stripe_customer_id, created_at, trial_end")
        .eq("stripe_subscription_id", subId)
        .maybeSingle()
    );
    const who = sub && (await userBy(sub.user_id));
    if (!who) return;
    const about = `invoice:${invoice.id}:retry`;
    const amount = money(invoice.amount_due);
    const retry = `on ${day(invoice.next_payment_attempt)}`;
    const page = invoice.hosted_invoice_url;
    const send = (
      id: MailId,
      to: string | null,
      mail: Parameters<typeof post>[0]["mail"],
      mine = true
    ) => (on.has(id) ? post({ id, about, userId: mine ? who.id : null, to, mail }) : null);
    if (sub.plan_id === TUTOR_PLAN) {
      const students = await studentsOf(who.id);
      const url = page ?? `${appUrl()}/tutor?page=code`;
      // the invoice is made the day the payment falls due
      const stops = invoice.created + TUTOR_GRACE_DAYS * 86_400;
      const first = neverBegan(
        { createdAt: sub.created_at, trialEnd: sub.trial_end },
        invoice.created * 1000
      );
      const until = !first && stops * 1000 > Date.now() ? day(stops) : null;
      await send(
        "tutor/tutor-card-failed",
        who.email,
        tutor.tutorCardFailed({ amount, retry, until, students, url })
      );
      return;
    }
    if (sub.plan_id !== PRO_PLAN.id) return;
    const payer = await parentPayer(
      { id: who.id, clerkId: who.clerk_id, email: who.email },
      { customerId: sub.stripe_customer_id, subscriptionId: subId },
      appUrl()
    );
    if (payer)
      await send(
        "parent/card-failed",
        payer.email,
        parent.cardFailed({
          student: name(who.first_name),
          what: PRO_PLAN.name,
          amount,
          retry,
          off: true,
          url: page ?? payer.manageUrl,
        }),
        false
      );
    else
      await send(
        "student/card-failed",
        who.email,
        student.cardFailed({
          plan: PRO_PLAN.name,
          amount,
          retry,
          off: true,
          url: page ?? `${appUrl()}${settingsHref("plan")}`,
        })
      );
  });

/** Whoever paid for the student's newest purchase, by account; null when that is not known. */
async function newestBuyer(clerkId: string): Promise<string | null> {
  const bought = await one<{ source_ref: string | null }>(
    untypedAdmin()
      .from("plan_grants")
      .select("source_ref")
      .eq("user_id", clerkId)
      .eq("source", "purchase")
      .is("revoked_at", null)
      .order("created_at", { ascending: false })
      .limit(1)
      .maybeSingle()
  );
  if (!bought?.source_ref?.startsWith("cs_")) return null;
  const { metadata } = await stripe.checkout.sessions.retrieve(bought.source_ref);
  return metadata?.buyerId ?? metadata?.userId ?? null;
}

/** A renewing plan ended. Not when something better took its place (Pro ends when the Cohort or Private starts), except
 *  to a parent whose plan someone else's purchase ended: nobody had told them (2027-01-01). */
export const planEnded = (saved: { user_id: string; plan_id: string }, subId: string) =>
  ifOn(["student/plan-ended", "parent/plan-ended", "tutor/tutor-plan-ended"], async (on) => {
    const who = await userBy(saved.user_id);
    if (!who) return;
    const about = `sub:${subId}`;
    if (saved.plan_id === TUTOR_PLAN) {
      if (!on.has("tutor/tutor-plan-ended")) return;
      const mail = tutor.tutorPlanEnded({
        students: await studentsOf(who.id),
        url: `${appUrl()}${ROUTES.tutors}`,
      });
      await post({ id: "tutor/tutor-plan-ended", about, userId: who.id, to: who.email, mail });
      return;
    }
    if (saved.plan_id !== PRO_PLAN.id) return;
    const { getPlan } = await import("@/lib/plans");
    const now = (await getPlan(saved.user_id)).planId;
    const paid = on.has("parent/plan-ended") ? await payerOf(saved.user_id, subId) : null;
    if (now !== "free" && (!paid || (await newestBuyer(saved.user_id)) !== saved.user_id)) return;
    if (paid)
      await post({
        id: "parent/plan-ended",
        about,
        userId: null,
        to: paid.payer.email,
        mail: proEnded({
          student: name(who.first_name),
          plan: PRO_PLAN.name,
          instead: now === "free" ? null : PLAN_NAMES[now],
          url: paid.payer.manageUrl,
        }),
      });
    if (now !== "free") return;
    if (!on.has("student/plan-ended")) return;
    const mail = student.planEnded({
      first: who.first_name,
      plan: PRO_PLAN.name,
      url: `${appUrl()}/dashboard/student`,
    });
    await post({ id: "student/plan-ended", about, userId: who.id, to: who.email, mail });
  });

/** Money went back. `before`: what had been refunded of this charge already, so each part is its own email. */
export const refunded = (charge: Stripe.Charge, before: number, what: string, buyer: Buyer) =>
  ifOn(["parent/refunded"], async () => {
    const cents = charge.amount_refunded - before;
    if (cents <= 0) return;
    const mail = parent.refunded({ amount: money(cents), what, days: "5 to 10 business days" });
    await post({
      id: "parent/refunded",
      about: `charge:${charge.id}:${charge.amount_refunded}`,
      userId: null,
      to: buyer.email ?? charge.billing_details?.email ?? null,
      mail,
    });
  });
