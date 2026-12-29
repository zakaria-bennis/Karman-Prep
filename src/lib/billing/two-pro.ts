// Two people can each pay for one student's Pro at the same time: the student on our payment page and a
// parent from the student's link, each with a Stripe customer of their own. Both plans then renew. The
// founder is told, once per pair, and decides which one to end: nothing is canceled here. Called by the
// Stripe webhook once a plan is recorded. Throws when the alert could not be sent or the plans could not
// be read, so Stripe sends the event again. Server only.
import { PRO_PLAN } from "@/lib/marketing/offer";
import { createAdminClient } from "@/lib/supabase/server";
import { alertUntilSent, buyerOf } from "./alerts";
import { LIVE_SUBSCRIPTION_STATUSES } from "./subscription-pick";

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
