import "server-only";
// Whether a Cohort purchase was refunded, asked of its own checkout. A paused one (a failed installment, an
// open dispute) has the same revoked grant and is not a refund, so the grant alone cannot say. Nor can it say
// when: a purchase paused first and refunded later keeps the date of the pause.
import type Stripe from "stripe";
import { stripe } from "@/lib/integrations/stripe/client";
import { createAdminClient } from "@/lib/supabase/server";
import { notAtStripe } from "./rules";
import { canceledSeat } from "./seat-canceled";

/** `at`: when the money went back; null when nothing says (the grant's own end is then the best there is). */
export type SeatRefund = { at: number | null };

/** The refund that finished giving a charge back: its newest that sent money. */
function lastRefund(charge: Stripe.Charge): number | null {
  const sent = (charge.refunds?.data ?? []).filter(
    (r) => r.status !== "failed" && r.status !== "canceled"
  );
  return sent.length ? Math.max(...sent.map((r) => r.created)) * 1000 : null;
}

/** The refund of a Cohort purchase, or null when it was not refunded. Refunded means its seat reservation was
 *  cancelled (stripe-events.ts removeCheckoutGrant), or the charge of its checkout was given back in full (a
 *  partial refund keeps the seat: rules.ts refundRule), or the founder canceled it in Admin, whatever part of
 *  the money goes back (seat-canceled.ts). A checkout Stripe does not know (a test row) counts
 *  as refunded. A cancelled reservation is never written again, so its last change is the refund. Throws when
 *  it cannot be read. */
export async function seatRefund(sourceRef: string): Promise<SeatRefund | null> {
  const db = createAdminClient();
  const reservation = sourceRef.startsWith("reservation:") ? sourceRef.slice(12) : null;
  const seats = db.from("seat_reservations").select("status, updated_at");
  const { data, error } = await (reservation
    ? seats.eq("id", reservation)
    : seats.eq("stripe_checkout_session_id", sourceRef));
  if (error) throw new Error(`the seat could not be read: ${error.message}`);
  const cancelled = (data ?? []).find((s) => s.status === "cancelled");
  if (cancelled) return { at: Date.parse(cancelled.updated_at) || null };
  if (!sourceRef.startsWith("cs_")) return null;
  const byAdmin = await canceledSeat(sourceRef);
  if (byAdmin) return { at: Date.parse(byAdmin.at) || null };
  try {
    const session = await stripe.checkout.sessions.retrieve(sourceRef, {
      expand: ["payment_intent.latest_charge.refunds"],
    });
    const pi = session.payment_intent;
    const charge = pi && typeof pi !== "string" ? pi.latest_charge : null;
    if (!charge || typeof charge === "string") return null;
    const back = charge.refunded || charge.amount_refunded >= charge.amount;
    return back ? { at: lastRefund(charge) } : null;
  } catch (e) {
    if (notAtStripe(e)) return { at: null };
    throw e;
  }
}

/** The same answer for a screen that asks every few seconds (Chat), kept a minute per purchase. Only finished
 *  answers: on Cloudflare Workers a promise started by one request must not be awaited by another. */
const KEEP_MS = 60_000;
const kept = new Map<string, { at: number; back: SeatRefund | null }>();
export async function seatRefundCached(sourceRef: string): Promise<SeatRefund | null> {
  const hit = kept.get(sourceRef);
  if (hit && Date.now() - hit.at < KEEP_MS) return hit.back;
  const back = await seatRefund(sourceRef);
  if (kept.size > 1000) kept.clear();
  kept.set(sourceRef, { at: Date.now(), back });
  return back;
}
