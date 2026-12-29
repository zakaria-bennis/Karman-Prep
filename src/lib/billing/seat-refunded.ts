import "server-only";
// Whether a Cohort purchase was refunded, asked of its own checkout. A paused one (a failed installment, an
// open dispute) has the same revoked grant and is not a refund, so the grant alone cannot say.
import { stripe } from "@/lib/integrations/stripe/client";
import { createAdminClient } from "@/lib/supabase/server";
import { notAtStripe } from "./rules";

/** Its seat reservation was cancelled (stripe-events.ts removeCheckoutGrant), or the charge of its checkout
 *  was given back in full (a partial refund keeps the seat: rules.ts refundRule). A checkout Stripe does not
 *  know (a test row) counts as refunded. Throws when it cannot be read. */
export async function seatRefunded(sourceRef: string): Promise<boolean> {
  const db = createAdminClient();
  const reservation = sourceRef.startsWith("reservation:") ? sourceRef.slice(12) : null;
  const { data, error } = await (reservation
    ? db.from("seat_reservations").select("status").eq("id", reservation)
    : db.from("seat_reservations").select("status").eq("stripe_checkout_session_id", sourceRef));
  if (error) throw new Error(`the seat could not be read: ${error.message}`);
  if ((data ?? []).some((s) => s.status === "cancelled")) return true;
  if (!sourceRef.startsWith("cs_")) return false;
  try {
    const session = await stripe.checkout.sessions.retrieve(sourceRef, {
      expand: ["payment_intent.latest_charge"],
    });
    const pi = session.payment_intent;
    const charge = pi && typeof pi !== "string" ? pi.latest_charge : null;
    return (
      !!charge &&
      typeof charge !== "string" &&
      (charge.refunded || charge.amount_refunded >= charge.amount)
    );
  } catch (e) {
    if (notAtStripe(e)) return true;
    throw e;
  }
}

/** The same answer for a screen that asks every few seconds (Chat), kept a minute per purchase. */
const KEEP_MS = 60_000;
const kept = new Map<string, { at: number; back: Promise<boolean> }>();
export function seatRefundedCached(sourceRef: string): Promise<boolean> {
  const hit = kept.get(sourceRef);
  if (hit && Date.now() - hit.at < KEEP_MS) return hit.back;
  if (kept.size > 1000) kept.clear();
  const back = seatRefunded(sourceRef);
  kept.set(sourceRef, { at: Date.now(), back });
  back.catch(() => kept.delete(sourceRef));
  return back;
}
