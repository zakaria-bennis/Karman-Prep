"use server";

/*
 * A student who paid for their own Cohort seat: the payments still to come after the deposit, and the card they are
 * taken from (Settings, Plan). The seat has a Stripe customer of its own, so the Pro plan's card and receipts are not
 * its own. Only the one who paid, as a parent's (dashboard/parent/actions.ts openSeatBillingAction).
 */
import { customerPortalUrl } from "@/lib/billing-portal/stripe";
import { paidBy } from "@/lib/parent/seats";
import { stillToCome } from "@/lib/reserve/later-words";
import { untypedAdmin } from "@/lib/school/db";
import { ownStudent, viewedStudent, type Failure } from "./own-student";

type Seat = {
  stripe_customer_id: string | null;
  details: { buyer?: unknown } | null;
  payment_option: string | null;
  paid_at: string | null;
  program_id: string | null;
};

/** The newest seat this student paid for themself, or null. Throws when it cannot be read. */
async function ownSeat(clerkId: string): Promise<Seat | null> {
  const { data, error } = await untypedAdmin()
    .from("seat_reservations")
    .select("stripe_customer_id, details, payment_option, paid_at, program_id")
    .eq("clerk_user_id", clerkId)
    .in("status", ["paid", "placed"])
    .order("paid_at", { ascending: false });
  if (error) throw new Error(`the student's seats could not be read: ${error.message}`);
  return ((data ?? []) as Seat[]).find((s) => paidBy(s, clerkId)) ?? null;
}

export type SeatReceipt = { id: string; at: string; cents: number; url: string | null };

/** What the seat's card paid, newest first. Stripe's own page lists invoices only, and a deposit has none. */
async function receiptsOf(customer: string): Promise<SeatReceipt[]> {
  const { stripe } = await import("@/lib/integrations/stripe/client");
  const { data } = await stripe.charges.list({ customer, limit: 24 });
  return data
    .filter((c) => c.paid)
    .map((c) => ({
      id: c.id,
      at: new Date(c.created * 1000).toISOString(),
      cents: c.amount,
      url: c.receipt_url ?? null,
    }));
}

/** Null for a student with no seat of their own to pay for. `toCome`: null once nothing more is taken. */
export async function actionSeatPayments(): Promise<
  { ok: true; seat: { toCome: string | null; receipts: SeatReceipt[] } | null } | Failure
> {
  const who = await viewedStudent();
  if (!who.ok) return who;
  try {
    const seat = await ownSeat(who.student.clerkId);
    const later = seat?.payment_option === "installments";
    return {
      ok: true,
      seat: seat && {
        toCome: later ? stillToCome(seat.paid_at, seat.program_id) : null,
        receipts: await receiptsOf(seat.stripe_customer_id!),
      },
    };
  } catch (e) {
    console.error("[billing] the seat's payments were not read", e);
    return { ok: false, error: "Your Cohort payments didn't load. Try again in a moment." };
  }
}

/** Opens Stripe's page for the seat's card and receipts. */
export async function actionSeatBilling(): Promise<{ ok: true; url: string } | Failure> {
  const who = await ownStudent();
  if (!who.ok) return who;
  try {
    const seat = await ownSeat(who.student.clerkId);
    if (!seat?.stripe_customer_id) return { ok: false, error: "Try that again." };
    const url = await customerPortalUrl(seat.stripe_customer_id, "/dashboard/student", {
      cancel: true,
    });
    return { ok: true, url };
  } catch (e) {
    console.error("[billing] the seat's billing did not open", e);
    return { ok: false, error: "Stripe couldn't open billing. Try again in a minute." };
  }
}
