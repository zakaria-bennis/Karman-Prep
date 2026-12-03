import "server-only";
/*
 * Whose money a connected student's plan is, for the parent portal's Account page and its "Card and
 * invoices" button. Billing belongs to the person who paid and to nobody else (founder, 2026-11-30:
 * payer only): another connected parent sees the plan's name and state, never the payments, the
 * receipts or Stripe.
 *
 * A plan is paid for in one of two ways, and each keeps its Stripe customer in its own table:
 *   subscriptions       Practice, Pro and Private, bought from an account
 *   seat_reservations   a Cohort seat, reserved by a parent or the student (src/lib/reserve)
 * A Cohort seat has no subscriptions row, so reading that table alone left the parent who paid for the
 * seat with no receipts and no way to their card once the student connected (found 2026-12-01).
 */
import { isPayer, isPlaceholderCustomer, mayCreateTestCustomer } from "@/lib/billing-portal/stripe";
import type { UntypedAdmin } from "@/lib/school/db";
import { pickSubscription } from "@/lib/billing/subscription-pick";
import { paidBy } from "./seats";

export interface BillingSource {
  /** The newest subscription's state ("active", "past_due", ...), or null when there is none. */
  status: string | null;
  /** The Stripe customer the plan is billed to, or null when nothing was paid through Stripe. */
  customerId: string | null;
  /** A development seed's stand-in customer, which Stripe has never heard of. */
  placeholder: boolean;
  /** The viewer is the one who paid. */
  payer: boolean;
}

type Viewer = { clerkId: string; email: string | null };
type SubRow = { status: string | null; stripe_customer_id: string | null };
type SeatRow = { stripe_customer_id: string | null; details: { buyer?: unknown } | null };

export async function billingSource(
  db: UntypedAdmin,
  studentClerkId: string,
  viewer: Viewer,
  payerOf: (customerId: string, viewer: Viewer) => Promise<boolean> = isPayer
): Promise<BillingSource> {
  // A family can hold more than one row (an ended plan and a new one): the newest with a customer.
  const { data: subs } = await db
    .from("subscriptions")
    .select("status, stripe_customer_id")
    .eq("user_id", studentClerkId)
    .order("created_at", { ascending: false });
  const rows = (subs ?? []) as SubRow[];
  const picked = pickSubscription(rows);
  const status = picked?.status ?? null;
  const customerId =
    picked?.stripe_customer_id ??
    rows.find((r) => r.stripe_customer_id)?.stripe_customer_id ??
    null;
  if (customerId) {
    if (isPlaceholderCustomer(customerId))
      return { status, customerId, placeholder: true, payer: mayCreateTestCustomer() };
    return { status, customerId, placeholder: false, payer: await payerOf(customerId, viewer) };
  }
  const { data: seats } = await db
    .from("seat_reservations")
    .select("stripe_customer_id, details")
    .eq("clerk_user_id", studentClerkId)
    // a refunded seat is "cancelled": the parent who paid still sees that payment, marked refunded
    .in("status", ["paid", "placed", "cancelled"])
    .order("paid_at", { ascending: false })
    .limit(1);
  const seat = ((seats ?? []) as SeatRow[])[0];
  if (!seat?.stripe_customer_id)
    return { status, customerId: null, placeholder: false, payer: false };
  return {
    status,
    customerId: seat.stripe_customer_id,
    placeholder: false,
    payer: paidBy(seat, viewer.clerkId),
  };
}
