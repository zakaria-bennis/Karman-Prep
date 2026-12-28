// Whether a reservation still marked "started" has already been paid for. A payment from a bank takes a
// few business days, and its seat stays "started" until the money arrives; the parent may come back
// before then to reserve for another child. That reservation is finished with: it is never filled in
// again, nor handed back as the unfinished one (service.ts). Server only.
import { stripe } from "@/lib/integrations/stripe/client";
import { bankFailed, notAtStripe } from "@/lib/billing/rules";

/** "free": nothing was paid, or the bank payment failed. "made": a payment was made and is kept.
 *  "unknown": Stripe could not be asked. */
export async function checkoutMade(r: {
  stripe_checkout_session_id: string | null;
}): Promise<"free" | "made" | "unknown"> {
  if (!r.stripe_checkout_session_id) return "free";
  try {
    const session = await stripe.checkout.sessions.retrieve(r.stripe_checkout_session_id, {
      expand: ["payment_intent"],
    });
    return session.status === "complete" && !bankFailed(session) ? "made" : "free";
  } catch (e) {
    if (notAtStripe(e)) return "free";
    console.error("[reserve] could not ask Stripe about an unfinished reservation", e);
    return "unknown";
  }
}
