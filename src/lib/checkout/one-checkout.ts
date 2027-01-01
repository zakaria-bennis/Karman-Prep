// One open checkout per student for a renewing plan (reliability B3, 2026-12-22), and for Private hours (2027-01-01:
// Pay pressed on a phone and a laptop in the same second took two packages). Every press of a plan
// button used to open another one, so two tabs could each be paid and make two subscriptions. Now:
//   - a second press for the same plan gets the checkout already open, which Stripe takes one payment
//     for (each of the payment page's two: the list of ways, and the one-tap buttons);
//   - a press for another term closes the one before it: an account holds one renewing plan;
//   - once one is paid, whatever is still open closes (closeOpenRenewals), so a tab left behind
//     cannot be paid again.
// A Cohort seat has the same rule of its own (cohort-twice.ts). A second package is a real purchase: once the first
// is paid, the next press opens a new checkout, and nothing is closed for it. If Stripe cannot be asked, the checkout opens as before: a sale is never stopped here.
// Server only.
import type Stripe from "stripe";
import { getCheckoutPrice, stripe } from "@/lib/integrations/stripe/client";
import { isSubscriptionPlan, type StripePriceSpec } from "@/lib/integrations/stripe/prices";
import {
  purchaseMetadataSchema,
  subscriptionMetadataSchema,
} from "@/lib/integrations/stripe/schemas";

type Session = Stripe.Checkout.Session;

/** A checkout about to run out is not handed to someone starting to pay. */
const TIME_TO_PAY_S = 30 * 60;

/** This customer's open checkouts for a renewing plan of ours (not a school's invoice, say), or for hours, for this
 *  student: a parent may be paying for two of their children at once. */
async function openOnes(
  customerId: string,
  userId: string,
  mode: "subscription" | "payment"
): Promise<Session[]> {
  const { data } = await stripe.checkout.sessions.list({
    customer: customerId,
    status: "open",
    limit: 100,
    expand: ["data.line_items"],
  });
  return data.filter(
    (s) =>
      s.status === "open" &&
      s.mode === mode &&
      s.metadata?.userId === userId &&
      // a Cohort seat is paid once too, and has its own rule
      s.metadata?.planId !== "cohort" &&
      (mode === "payment" ? purchaseMetadataSchema : subscriptionMetadataSchema).safeParse(
        s.metadata ?? {}
      ).success
  );
}

const close = (sessions: readonly Session[]) =>
  Promise.all(
    sessions.map((s) =>
      // paid, or already run out, in the meantime: nothing to close
      stripe.checkout.sessions.expire(s.id).catch((e: unknown) => {
        console.error("[one-checkout] not closed", s.id, e instanceof Error ? e.message : e);
      })
    )
  );

/** The checkout already open for this plan, to be paid instead of a new one, or null. A press of a plan
 *  button also closes any open one for another plan or term, or at an old price. `tap`: the one behind
 *  the one-tap buttons, asked for by a payment page already on screen, so nothing is closed. */
export async function openCheckout({
  customerId,
  userId,
  spec,
  trialDays = 0,
  tap = false,
}: {
  customerId: string;
  /** The student the plan is for. */
  userId: string;
  spec: StripePriceSpec;
  trialDays?: number;
  tap?: boolean;
}): Promise<Session | null> {
  try {
    const [open, price] = await Promise.all([
      openOnes(customerId, userId, isSubscriptionPlan(spec.planId) ? "subscription" : "payment"),
      getCheckoutPrice(spec),
    ]);
    const same = (s: Session) =>
      s.metadata?.planId === spec.planId &&
      s.metadata?.term === spec.term &&
      Number(s.metadata?.trial ?? 0) === trialDays &&
      s.line_items?.data[0]?.price?.id === price.id &&
      s.expires_at - Date.now() / 1000 > TIME_TO_PAY_S;
    if (!tap) await close(open.filter((s) => !same(s)));
    return open.find((s) => same(s) && (s.metadata?.way === "tap") === tap) ?? null;
  } catch (e) {
    console.error("[one-checkout] open checkouts not read", e instanceof Error ? e.message : e);
    return null;
  }
}

/** One was paid: every other renewing checkout this customer still has open for the same student is
 *  closed. Never throws. */
export async function closeOpenRenewals(customerId: string, userId: string): Promise<void> {
  try {
    await close(await openOnes(customerId, userId, "subscription"));
  } catch (e) {
    console.error("[one-checkout] open checkouts not read", e instanceof Error ? e.message : e);
  }
}
