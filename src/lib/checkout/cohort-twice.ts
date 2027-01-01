// A Cohort seat is paid once. A student placed in a class opens the payment from their Plan screen, and every
// press used to open a page of its own at Stripe, so two tabs could each be paid: the family was charged twice and
// nobody was told. Now a new page closes the ones before it, and a payment that still gets through for a seat
// already paid gives nothing, and the founder and the family hear that it goes back (as for a reserved seat,
// reserve/duplicate.ts). Server only.
import * as Sentry from "@sentry/nextjs";
import type Stripe from "stripe";
import { alertUntilSent, buyerOf } from "@/lib/billing/alerts";
import { about, money } from "@/lib/billing/alert-text";
import { stripe } from "@/lib/integrations/stripe/client";
import { paidTwice } from "@/lib/mail/seat";
import { sendMail } from "@/lib/mail/send";
import { getPlan } from "@/lib/plans";
import { createAdminClient } from "@/lib/supabase/server";

/** An environment without SITE_PASSWORD: getPlan reads only what was paid or granted. */
const PAID_ONLY = {} as const;
/** Two payments this close together may each have found no seat yet. */
const SAME_MOMENT_MS = 60_000;

/** Stripe sends a message again for three days: a payment older than that is not one still on its way. */
const ON_ITS_WAY_MS = 3 * 24 * 60 * 60 * 1000;

/** Before a new seat payment opens: closes the ones this student still has open. True when one of them was paid
 *  and Stripe's message about it has not arrived yet, so the seat does not show: no new payment then. Never
 *  throws: a sale is never stopped by a failed read. */
export async function closeOpenSeats(customerId: string, userId: string): Promise<boolean> {
  try {
    const { data } = await stripe.checkout.sessions.list({ customer: customerId, limit: 100 });
    const seats = data.filter(
      (s) => s.metadata?.planId === "cohort" && s.metadata.userId === userId
    );
    await Promise.all(
      seats
        .filter((s) => s.status === "open")
        // paid, or already run out, in the meantime: nothing to close
        .map((s) => stripe.checkout.sessions.expire(s.id).catch(() => null))
    );
    const since = Date.now() - ON_ITS_WAY_MS;
    const paid = seats.filter(
      (s) => s.status === "complete" && s.payment_status !== "unpaid" && s.created * 1000 > since
    );
    if (!paid.length) return false;
    // one that gave its seat and was then refunded is over: the student may buy again
    const given = new Set((await seatGrants(userId)).map((g) => g.source_ref));
    return paid.some((s) => !given.has(s.id));
  } catch (e) {
    console.error("[cohort-twice] open seat payments not read", e instanceof Error ? e.message : e);
    return false;
  }
}

type SeatGrant = {
  id: string;
  source_ref: string | null;
  created_at: string;
  revoked_at: string | null;
};

async function seatGrants(userId: string): Promise<SeatGrant[]> {
  const { data, error } = await createAdminClient()
    .from("plan_grants")
    .select("id, source_ref, created_at, revoked_at")
    .eq("user_id", userId)
    .eq("source", "purchase")
    .eq("plan_id", "cohort");
  if (error) throw new Error(`the Cohort purchases could not be read: ${error.message}`);
  return ((data ?? []) as SeatGrant[]).filter((g) => g.source_ref !== null);
}

/** Whether another payment already holds this student's seat, asked before this one gives anything. One paused
 *  for a missed installment does not count: this payment is then what opens it. */
export async function seatPaidAlready(userId: string, checkoutId: string): Promise<boolean> {
  // this payment's own, from an earlier copy of the same message
  if ((await seatGrants(userId)).some((g) => g.source_ref === checkoutId)) return false;
  const plan = await getPlan(userId, undefined, undefined, PAID_ONLY);
  return (
    !!plan.cohortOpens || plan.sources.some((s) => s.planId === "cohort" && s.kind === "purchase")
  );
}

/** Two payments in the same second each found no seat: the later one's is taken back. True when that was
 *  this one. */
export async function lostTheSeat(userId: string, checkoutId: string): Promise<boolean> {
  const all = await seatGrants(userId);
  const mine = all.find((g) => g.source_ref === checkoutId);
  // Stripe can send one payment's message twice at once: the other copy has already taken it back
  if (!mine) return true;
  const at = Date.parse(mine.created_at);
  const first = all.some((g) => {
    const apart = at - Date.parse(g.created_at);
    return (
      g.id !== mine.id &&
      g.revoked_at === null &&
      Math.abs(apart) < SAME_MOMENT_MS &&
      (apart > 0 || (apart === 0 && g.id < mine.id))
    );
  });
  if (!first) return false;
  const { error } = await createAdminClient().from("plan_grants").delete().eq("id", mine.id);
  if (error) throw new Error(`a second seat was not taken back: ${error.message}`);
  return true;
}

/** The founder is told to refund it, and the family that it comes back. Safe to repeat: once each. */
export async function tellSeatPaidTwice(
  session: Stripe.Checkout.Session,
  userId: string
): Promise<void> {
  Sentry.captureMessage("cohort seat paid twice", {
    level: "error",
    tags: { area: "checkout" },
    extra: { refund: session.id },
  });
  const buyer = await buyerOf(userId, session.customer_details?.phone ?? null);
  const amount = money(session.amount_total ?? 0);
  const first = buyer.name?.split(" ")[0] ?? "A student";
  if (buyer.email)
    await sendMail(buyer.email, paidTwice({ student: first, amount }), {
      once: `seat-paid-twice:${session.id}`,
    }).catch((e) => console.error("[cohort-twice] a family was not told of a second payment", e));
  await alertUntilSent(`seat-paid-twice:${session.id}`, "seat-paid-twice", {
    subject: `REFUND: a second payment for ${first}'s cohort seat, ${amount}`,
    lines: [
      "The same seat was paid twice, from two payment pages. Refund the second payment in Stripe.",
      `Refund checkout ${session.id} (${amount}).`,
      "The seat itself is paid and open as usual. No installment plan was made for the second payment.",
      "",
      ...about(buyer),
    ],
  });
}

/** A reserved seat was claimed by a student who had already paid for one: both are paid, and only the family knows
 *  which they meant. The founder is told. Safe to repeat: once for each seat. */
export async function tellTwoSeats(studentClerkId: string, ref: string): Promise<void> {
  const buyer = await buyerOf(studentClerkId, null);
  const first = buyer.name?.split(" ")[0] ?? "A student";
  await alertUntilSent(`two-seats:${ref}`, "two-seats", {
    subject: `CHECK: ${first} now holds two paid Cohort seats`,
    lines: [
      "A seat reserved on the site was claimed by a student who had already bought one. Both are paid.",
      "Ask the family which one they want, and refund the other in Stripe.",
      `The seat just claimed: ${ref}.`,
      "",
      ...about(buyer),
    ],
  });
}
