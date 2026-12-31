/*
 * How long Pro lasts, changed from the next payment on (founder, 2026-12-30: "nobody pays twice"). Stripe holds the
 * change as a schedule on the plan: the time paid for runs out first, then the new length is charged. Until then the
 * plan carries the length it goes to. Stripe refuses to end a plan with such a schedule on it, so whatever sets
 * an end lets go of it first (dropTermChange). Server only, except the pure nextTermOf.
 */
import type Stripe from "stripe";
import { stripe } from "@/lib/integrations/stripe/client";
import { PRO_TERMS, type ProTerm } from "@/lib/marketing/offer";

/** Set on the Stripe subscription: the length it goes to at the next payment. */
export const NEXT_TERM = "next_term";

const isTerm = (t: unknown): t is ProTerm => PRO_TERMS.some((x) => x.term === t);

/** The length the plan goes to at its next payment, or null when it stays as it is. */
export function nextTermOf(
  sub: Pick<Stripe.Subscription, "metadata">,
  term: string
): ProTerm | null {
  const next = sub.metadata?.[NEXT_TERM];
  return isTerm(next) && next !== term ? next : null;
}

const scheduleOf = (sub: Pick<Stripe.Subscription, "schedule">) =>
  typeof sub.schedule === "string" ? sub.schedule : (sub.schedule?.id ?? null);

/** Lets go of a change that is waiting, or one that has happened. Nothing is charged by it. */
export async function dropTermChange(sub: Stripe.Subscription): Promise<void> {
  const schedule = scheduleOf(sub);
  if (!sub.metadata?.[NEXT_TERM]) return;
  if (schedule) await stripe.subscriptionSchedules.release(schedule);
  await stripe.subscriptions.update(sub.id, { metadata: { [NEXT_TERM]: "" } });
}

/** The new length has begun: the schedule has done its work, and is let go of so the plan can end. */
export async function settleTermChange(sub: Stripe.Subscription, term: string): Promise<void> {
  if (sub.metadata?.[NEXT_TERM] === term) await dropTermChange(sub);
}

/** Sets the plan to go to `price` when the time paid for runs out. In its free days nothing is paid for yet, so
 *  the first payment is simply the new one. */
export async function setTermChange(
  sub: Stripe.Subscription,
  term: ProTerm,
  price: string
): Promise<void> {
  const item = sub.items.data[0]!;
  await dropTermChange(sub);
  if (sub.status === "trialing") {
    await stripe.subscriptions.update(sub.id, {
      items: [{ id: item.id, price }],
      proration_behavior: "none",
      ...(sub.trial_end ? { trial_end: sub.trial_end } : {}),
      metadata: { term },
    });
    return;
  }
  const made = await stripe.subscriptionSchedules.create({ from_subscription: sub.id });
  try {
    const months = PRO_TERMS.find((t) => t.term === term)!.months;
    await stripe.subscriptionSchedules.update(made.id, {
      end_behavior: "release",
      proration_behavior: "none",
      phases: [
        {
          items: [{ price: item.price.id, quantity: 1 }],
          start_date: made.phases[0]!.start_date,
          end_date: item.current_period_end,
          proration_behavior: "none",
        },
        {
          items: [{ price, quantity: 1 }],
          duration: { interval: "month", interval_count: months },
          billing_cycle_anchor: "phase_start",
          proration_behavior: "none",
          metadata: { term },
        },
      ],
    });
    await stripe.subscriptions.update(sub.id, { metadata: { [NEXT_TERM]: term } });
  } catch (e) {
    // half made is not made: the plan renews as it was
    await stripe.subscriptionSchedules.release(made.id).catch((x: unknown) => {
      console.error("[billing] a half-made change of length was not let go of", x);
    });
    throw e;
  }
}

/** A new card is the plan's from now on: the schedule would otherwise charge the old one. */
export async function cardForTermChange(sub: Stripe.Subscription, card: string): Promise<void> {
  const schedule = sub.metadata?.[NEXT_TERM] ? scheduleOf(sub) : null;
  if (schedule)
    await stripe.subscriptionSchedules.update(schedule, {
      default_settings: { default_payment_method: card },
    });
}
