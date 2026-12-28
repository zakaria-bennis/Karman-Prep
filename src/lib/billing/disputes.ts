// A payer asked their bank to take a payment back (a dispute). Stripe holds the money until the bank
// decides, and gives a day to answer by. The founder is told when one opens and again when it is settled;
// the plan itself is theirs to change. Kept apart from stripe-events.ts for its length. Server only.
import type Stripe from "stripe";
import { stripe } from "@/lib/integrations/stripe/client";
import { disputeText } from "./alert-text";
import { alertUntilSent, buyerOf } from "./alerts";
import { planLabel } from "./stripe-events";

const idOf = (x: string | { id: string } | null | undefined) =>
  typeof x === "string" ? x : (x?.id ?? null);

/** Throws when Stripe cannot be asked or the alert is not sent, so the webhook is tried again. */
export async function onDispute(sent: Stripe.Dispute, closed: boolean): Promise<void> {
  const chargeId = idOf(sent.charge);
  const [dispute, charge] = await Promise.all([
    // as it is now: events arrive out of order
    stripe.disputes.retrieve(sent.id),
    chargeId ? stripe.charges.retrieve(chargeId, { expand: ["payment_intent"] }) : null,
  ]);
  const pi = charge?.payment_intent;
  const meta = (pi && typeof pi !== "string" ? pi.metadata : null) ?? {};
  const buyer = await buyerOf(
    meta.buyerId ?? meta.userId ?? null,
    charge?.billing_details?.phone ?? null
  );
  await alertUntilSent(
    `dispute:${dispute.id}:${closed ? "closed" : "opened"}`,
    "dispute",
    disputeText({
      what: meta.planId ? planLabel(meta.planId, meta.term) : null,
      cents: dispute.amount,
      status: dispute.status,
      closed,
      reason: dispute.reason,
      dueBy: dispute.evidence_details?.due_by ?? null,
      charge: chargeId ?? dispute.id,
      buyer: {
        ...buyer,
        name: buyer.name ?? charge?.billing_details?.name ?? null,
        email: buyer.email ?? charge?.billing_details?.email ?? null,
      },
    })
  );
}
