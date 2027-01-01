// Two people can each pay for one student's Pro at the same time: the student on our payment page and a
// parent from the student's link, each with a Stripe customer of their own. Both plans then renew. The
// one still in its free days, where nobody has been charged, is ended here (endSecondTrial). Where both were
// paid, the founder is told, once per pair, and decides which one to end. Called by the
// Stripe webhook once a plan is recorded. Throws when the alert could not be sent or the plans could not
// be read, so Stripe sends the event again. Server only.
import type Stripe from "stripe";
import { notAtStripe } from "@/lib/billing/rules";
import { stripe } from "@/lib/integrations/stripe/client";
import { ENDS_WITH_COHORT } from "@/lib/checkout/renewing";
import { PRO_PLAN } from "@/lib/marketing/offer";
import { createAdminClient } from "@/lib/supabase/server";
import { alertUntilSent, buyerOf } from "./alerts";
import { LIVE_SUBSCRIPTION_STATUSES } from "./subscription-pick";

/** Kept on a second plan ended in its free days, so its paid page says so whenever it is opened. */
export const SECOND_PRO = "second_pro";
export const wasSecondPro = (sub: Pick<Stripe.Subscription, "metadata">) =>
  !!sub.metadata?.[SECOND_PRO];

const LIVE = new Set<string>(LIVE_SUBSCRIPTION_STATUSES);

/** The family set it to end, so it is no plan to keep. The 12 months, and a plan a Cohort seat ends, are. */
const leaving = (sub: Stripe.Subscription) =>
  sub.cancel_at_period_end ||
  (!!sub.cancel_at && sub.metadata?.term !== "year" && !sub.metadata?.[ENDS_WITH_COHORT]);

/** Two links open at once, or two parents, and one student has two Pro plans that would both charge (2027-01-01:
 *  a parent canceled one and the other went on). One of them keeps running: the paid one, else the first begun.
 *  Any other still in its free days ends now, before it took anything. True when `sub` is one that ended. Called
 *  before the card's one trial is checked, which could take a payment for it. Throws when a plan cannot be read. */
export async function endSecondTrial(clerkId: string, sub: Stripe.Subscription): Promise<boolean> {
  if (wasSecondPro(sub)) {
    // marked, and then the cancel itself failed: it is asked for again
    return LIVE.has(sub.status) ? endNow(sub.id) : true;
  }
  if (!LIVE.has(sub.status) || leaving(sub)) return false;
  const { data, error } = await createAdminClient()
    .from("subscriptions")
    .select("stripe_subscription_id")
    .eq("user_id", clerkId)
    .eq("plan_id", PRO_PLAN.id)
    .in("status", [...LIVE_SUBSCRIPTION_STATUSES])
    .neq("stripe_subscription_id", sub.id);
  if (error) throw new Error(`the student's other plans could not be read: ${error.message}`);
  const others = await Promise.all(
    (data ?? []).map(({ stripe_subscription_id: id }) =>
      stripe.subscriptions.retrieve(String(id)).catch((e: unknown) => {
        if (notAtStripe(e)) return null;
        throw e;
      })
    )
  );
  const running = [sub, ...others].filter(
    (s): s is Stripe.Subscription => !!s && LIVE.has(s.status) && !leaving(s)
  );
  if (running.length < 2) return false;
  const free = (s: Stripe.Subscription) => (s.status === "trialing" ? 1 : 0);
  const [, ...rest] = running.sort(
    (a, b) => free(a) - free(b) || a.created - b.created || a.id.localeCompare(b.id)
  );
  const ended: string[] = [];
  for (const second of rest)
    if (second.status === "trialing" && (await endNow(second.id))) ended.push(second.id);
  return ended.includes(sub.id);
}

/** The page and the webhook can both get here at once: the other one's cancel is as good. False for a plan paid
 *  since it was read: it is never stopped here, and the founder is told of the two (alertSecondPro). */
async function endNow(id: string): Promise<boolean> {
  try {
    const now = await stripe.subscriptions.update(id, { metadata: { [SECOND_PRO]: "1" } });
    if (now.status !== "trialing" && LIVE.has(now.status)) {
      await stripe.subscriptions.update(id, { metadata: { [SECOND_PRO]: "" } });
      return false;
    }
    await stripe.subscriptions.cancel(id, {
      cancellation_details: { comment: "A second Pro plan for the same student, ended unpaid" },
    });
  } catch (e) {
    const now = await stripe.subscriptions.retrieve(id);
    if (now.status !== "canceled") throw e;
  }
  return true;
}

export async function alertSecondPro(clerkId: string, subscriptionId: string): Promise<void> {
  const { data, error } = await createAdminClient()
    .from("subscriptions")
    .select("stripe_subscription_id")
    .eq("user_id", clerkId)
    .eq("plan_id", PRO_PLAN.id)
    .in("status", [...LIVE_SUBSCRIPTION_STATUSES])
    .neq("stripe_subscription_id", subscriptionId);
  if (error) throw new Error(`the student's other plans could not be read: ${error.message}`);
  if (!data?.length) return;
  const student = await buyerOf(clerkId);
  const who = student.name || student.email || "A student";
  for (const other of data) {
    // the same pair in the same order, whichever of the two Stripe tells us about
    const pair = [subscriptionId, String(other.stripe_subscription_id)].sort();
    await alertUntilSent(`second-pro:${pair.join(":")}`, "second-pro", {
      subject: `${who} has two ${PRO_PLAN.name} plans that both renew`,
      lines: [
        `${who} now has two ${PRO_PLAN.name} plans. Two people may each have paid for one.`,
        "Nothing was canceled or refunded. Both keep charging until you cancel one in Stripe.",
        "Ask the family which one to keep, then cancel and refund the other.",
        `Subscriptions: ${pair.join(", ")}.`,
        `Student email: ${student.email ?? "not given"}.`,
      ],
    });
  }
}
