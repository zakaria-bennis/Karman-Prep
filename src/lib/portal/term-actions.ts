"use server";
/*
 * Changes how long Pro lasts, from the next payment on (founder, 2026-12-30): the time paid for runs out first, so
 * nobody pays twice. Only whoever pays for the plan can. The plan's own length again takes a waiting change back.
 * On a development seed (a made-up Stripe id) nothing is kept.
 */
import { syncProWithCohort } from "@/lib/checkout/pro-until-cohort";
import { getCheckoutPrice, stripe } from "@/lib/integrations/stripe/client";
import { findStripePrice } from "@/lib/integrations/stripe/prices";
import { billingFor, notPayer, pays } from "./billing-payer";
import { billingView, canChangeTerm, termInputSchema } from "./billing-model";
import { isDev, planRow, stateOf } from "./billing-stripe";
import { dropTermChange, setTermChange } from "./next-term";
import { portalDb, type Failure } from "./own-student";

const CANNOT = "This plan can't be changed right now.";

export async function actionChangeTerm(input: unknown): Promise<{ ok: true } | Failure> {
  const parsed = termInputSchema.safeParse(input);
  if (!parsed.success) return { ok: false, error: "Pick a length first." };
  const { term, child } = parsed.data;
  try {
    const who = await billingFor(child, true);
    if (!who.ok) return who;
    const row = await planRow(who.student.clerkId);
    if (!row) return { ok: false, error: CANNOT };
    if (!(await pays(row, who.viewer))) return notPayer(who.viewer);
    const dev = isDev(row.stripe_subscription_id);
    if (dev && process.env.NODE_ENV === "production") return { ok: false, error: CANNOT };
    // Stripe's word on whether it renews, not our table's (it can lag)
    const sub = dev ? null : await stripe.subscriptions.retrieve(row.stripe_subscription_id);
    const now = sub ? stateOf(row, sub) : row;
    if (!canChangeTerm(billingView(now, { card: null, receipts: [] })))
      return { ok: false, error: CANNOT };
    if (!sub) return { ok: true };
    if (term === row.billing_term) {
      await dropTermChange(sub);
      return { ok: true };
    }
    const spec = findStripePrice(row.plan_id, term);
    if (!spec) return { ok: false, error: CANNOT };
    await setTermChange(sub, term, (await getCheckoutPrice(spec)).id);
    // in the free days the length is another one at once: a Cohort seat that waits ends it, which the page says next
    if (sub.status === "trialing") {
      const saved = await portalDb()
        .from("subscriptions")
        .update({ billing_term: term })
        .eq("stripe_subscription_id", sub.id);
      // Stripe has it, and its webhook saves it too
      if (saved.error) console.error("[billing] the new length was not saved:", saved.error);
      await syncProWithCohort(row.user_id);
    }
    return { ok: true };
  } catch (e) {
    console.error("[billing] the length was not changed:", e instanceof Error ? e.message : e);
    return { ok: false, error: "That didn't go through, and your plan hasn't changed. Try again." };
  }
}
