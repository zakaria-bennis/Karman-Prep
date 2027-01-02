import "server-only";
/*
 * Whoever was told that a payment was declined is told when it goes through (billing.ts tells of the decline). Nobody
 * else is: a payment that worked the first time has nothing to put right. Each email is behind its switch.
 */
import type Stripe from "stripe";
import { money, type Buyer } from "@/lib/billing/alert-text";
import { payerOf } from "@/lib/billing/pro-payer";
import { PRO_PLAN } from "@/lib/marketing/offer";
import { settingsHref } from "@/lib/portal/settings-rules";
import { appUrl } from "@/lib/reserve/notify";
import { untypedAdmin } from "@/lib/school/db";
import { cohortStudent, type CohortPayer } from "./billing";
import { ifOn, name, one, userBy } from "./money-kit";
import { paymentThrough } from "./plan-news";
import { keyOf, post } from "./post";

const IDS = ["parent/payment-through", "student/payment-through"] as const;

interface Reader {
  /** The child's name for a parent, null for a student who pays alone. */
  student: string | null;
  userId: string | null;
  to: string | null;
}

async function tell(invoice: Stripe.Invoice, what: string, r: Reader, url: string) {
  const as = r.student ? "parent" : "student";
  const declined = (when: string) =>
    keyOf({ ...r, id: `${as}/card-failed`, about: `invoice:${invoice.id}:${when}` });
  const { data, error } = await untypedAdmin()
    .from("mail_log")
    .select("key")
    .in("key", [declined("retry"), declined("paused")])
    .limit(1);
  if (error) throw new Error(error.message);
  if (!data?.length) return;
  await post({
    id: `${as}/payment-through`,
    about: `invoice:${invoice.id}`,
    userId: r.userId,
    to: r.to,
    mail: paymentThrough({ student: r.student, what, amount: money(invoice.amount_paid), url }),
  });
}

/** A Cohort installment that had been declined is paid, and the plan is on. */
export const installmentThrough = (invoice: Stripe.Invoice, plan: CohortPayer, buyer: Buyer) =>
  ifOn(IDS, async (on) => {
    const alone = buyer.role === "student";
    if (!on.has(alone ? "student/payment-through" : "parent/payment-through")) return;
    const student = alone ? null : await cohortStudent(plan);
    const url = alone ? settingsHref("plan") : "/dashboard/parent?page=account";
    await tell(invoice, "Cohort", { student, userId: null, to: buyer.email }, `${appUrl()}${url}`);
  });

/** Pro's renewal that had been declined is paid. */
export const renewalThrough = (invoice: Stripe.Invoice, subId: string) =>
  ifOn(IDS, async (on) => {
    const sub = await one<{ user_id: string; plan_id: string }>(
      untypedAdmin()
        .from("subscriptions")
        .select("user_id, plan_id")
        .eq("stripe_subscription_id", subId)
        .maybeSingle()
    );
    if (sub?.plan_id !== PRO_PLAN.id) return;
    const paid = await payerOf(sub.user_id, subId);
    if (!on.has(paid ? "parent/payment-through" : "student/payment-through")) return;
    if (paid) {
      const reader = { student: name(paid.who.first_name), userId: null, to: paid.payer.email };
      return tell(invoice, PRO_PLAN.name, reader, paid.payer.manageUrl);
    }
    const who = await userBy(sub.user_id);
    if (!who) return;
    const url = `${appUrl()}${settingsHref("plan")}`;
    await tell(invoice, PRO_PLAN.name, { student: null, userId: who.id, to: who.email }, url);
  });
