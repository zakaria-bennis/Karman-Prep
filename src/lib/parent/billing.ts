import "server-only";
/*
 * Whose money a connected student's plan is, for the parent portal's Account page and its "Card and
 * invoices" button. Billing belongs to the person who paid and to nobody else (founder, 2026-11-30:
 * payer only): another connected parent sees the plan's name and state, never the payments, the
 * receipts or Stripe.
 *
 * A plan is paid for in one of two ways, and each keeps its Stripe customer in its own table:
 *   subscriptions       Pro and Private, bought from an account
 *   seat_reservations   a Cohort seat, reserved by a parent or the student (src/lib/reserve)
 * A Cohort seat has no subscriptions row, so reading that table alone left the parent who paid for the
 * seat with no receipts and no way to their card once the student connected (found 2026-12-01). A family can
 * have both, Pro first and the Cohort after it: a renewing plan still running comes first, then the seat,
 * then a plan that has ended, and the payments of every one the viewer paid for are theirs to see.
 */
import { isPayer, isPlaceholderCustomer, mayCreateTestCustomer } from "@/lib/billing-portal/stripe";
import type { UntypedAdmin } from "@/lib/school/db";
import {
  LIVE_SUBSCRIPTION_STATUSES,
  pickStripeCustomer,
  pickSubscription,
} from "@/lib/billing/subscription-pick";
import type { PlanId } from "@/lib/plans/catalog";
import { PLAN_NAMES } from "@/lib/student/plan-gate";
import { stillToCome } from "@/lib/reserve/later-words";
import { classWords, paidBy } from "./seats";

/** Stripe's own words on a payment of a renewing plan ("Subscription creation"): nobody's name for what was bought. */
const STRIPES_WORDS = /^(subscription (creation|update|cycle)|payment for invoice)/i;

/** What a payment is called on the parent's Account. `bought`: the plan it was for when Stripe has no words of ours. Never
 *  the plan the student has now: $199 for Pro read "Private 10" once the student bought hours (2027-01-01). */
export const paymentName = (description: string | null, bought: PlanId) =>
  description && !STRIPES_WORDS.test(description) ? description : PLAN_NAMES[bought];

export interface BillingSource {
  /** The renewing plan's state ("active", "past_due", ...); null when there is none, or when the plan is a
   *  Cohort seat bought after it ended. */
  status: string | null;
  /** A renewing plan is still running, or its payment is being tried again. */
  renewing: boolean;
  /** The Stripe customer the plan is billed to, or null when nothing was paid through Stripe. */
  customerId: string | null;
  /** A development seed's stand-in customer, which Stripe has never heard of. */
  placeholder: boolean;
  /** The viewer is the one who paid. */
  payer: boolean;
  /** Every Stripe customer the viewer paid through for this student, the plan's own first. */
  paid: string[];
  /** The Cohort payments still to come after the deposit, for the parent who paid it. */
  toCome: string | null;
  /** The viewer paid for a seat that stands. */
  paysSeat: boolean;
  /** Which class a paid seat is for, and when it starts. */
  classWords: string | null;
  /** The seat those payments are for: its card is not the Pro plan's, and is changed by itself. */
  seatId: string | null;
  /** The viewer's Stripe customer for the Pro plan, running or ended: a payment there without words of its own is Pro's,
   *  whatever plan the student has now. */
  proCustomer: string | null;
  /** The last day of a renewing plan that was canceled or never renews; null while it goes on. */
  endsAt: string | null;
  /** The plan is 12 months, paid once. */
  once: boolean;
  /** In the free days of a plan that goes on after them: the day of its first payment. */
  firstAt: string | null;
}

type Viewer = { clerkId: string; email: string | null };
type SubRow = {
  status: string | null;
  stripe_customer_id: string | null;
  cancel_at_period_end?: boolean | null;
  cancel_at?: string | null;
  current_period_end?: string | null;
  billing_term?: string | null;
  created_at?: string | null;
};

/** The day a waiting Cohort seat ends a 12-month plan begun before it: Stripe keeps the plan's own end, so its row does
 *  not say (checkout/pro-until-cohort.ts). Null for every other plan. */
export async function seatEndOf(
  studentClerkId: string,
  plan: Partial<SubRow>
): Promise<string | null> {
  if (plan.billing_term !== "year" || !plan.created_at) return null;
  const { seatEndsYear } = await import("@/lib/checkout/pro-until-cohort");
  const at = await seatEndsYear(studentClerkId, Date.parse(plan.created_at)).catch(() => null);
  // canceled by the family for an earlier day: that day stands
  const own = plan.cancel_at ?? (plan.cancel_at_period_end ? plan.current_period_end : null);
  return at && !(own && Date.parse(own) < Date.parse(at)) ? at : null;
}
type SeatRow = {
  id?: string;
  status: string | null;
  stripe_customer_id: string | null;
  details: { buyer?: unknown } | null;
  payment_option?: string | null;
  paid_at?: string | null;
  program_id?: string | null;
};

export async function billingSource(
  db: UntypedAdmin,
  studentClerkId: string,
  viewer: Viewer,
  payerOf: (customerId: string, viewer: Viewer) => Promise<boolean> = isPayer,
  seatEnd: typeof seatEndOf = seatEndOf
): Promise<BillingSource> {
  const [plans, reserved] = await Promise.all([
    // A family can hold more than one row (an ended plan and a new one): the newest with a customer.
    db
      .from("subscriptions")
      .select(
        "status, stripe_customer_id, cancel_at_period_end, cancel_at, current_period_end, billing_term, created_at"
      )
      .eq("user_id", studentClerkId)
      .order("created_at", { ascending: false }),
    db
      .from("seat_reservations")
      .select("id, status, stripe_customer_id, details, payment_option, paid_at, program_id")
      .eq("clerk_user_id", studentClerkId)
      // a refunded seat is "cancelled": the parent who paid still sees that payment, marked refunded
      .in("status", ["paid", "placed", "cancelled"])
      .order("paid_at", { ascending: false }),
  ]);
  // read as "no plan", a failed read would offer Pro to a family that pays for it
  if (plans.error) throw plans.error;
  if (reserved.error) throw reserved.error;
  const rows = (plans.data ?? []) as SubRow[];
  const plan = pickSubscription(rows);
  const status = plan?.status ?? null;
  const renewing = LIVE_SUBSCRIPTION_STATUSES.has(status ?? "");
  const endsAt = !renewing
    ? null
    : ((await seatEnd(studentClerkId, plan!)) ??
      plan?.cancel_at ??
      (plan?.cancel_at_period_end ? (plan.current_period_end ?? null) : null));
  const planCustomer = pickStripeCustomer(rows);
  const placeholder = !!planCustomer && isPlaceholderCustomer(planCustomer);
  const paysPlan = !planCustomer
    ? false
    : placeholder
      ? mayCreateTestCustomer()
      : await payerOf(planCustomer, viewer);

  const held = ((reserved.data ?? []) as SeatRow[]).filter((s) => s.stripe_customer_id);
  const seat = held.find((s) => s.status !== "cancelled") ?? held[0];
  const seatFirst =
    !!seat && !renewing && (!planCustomer || seat.status === "paid" || seat.status === "placed");

  const owed = held.find(
    (s) =>
      s.status !== "cancelled" && s.payment_option === "installments" && paidBy(s, viewer.clerkId)
  );
  const toCome = owed ? stillToCome(owed.paid_at ?? null, owed.program_id ?? null) : null;

  // a seat not in a class yet says which one it is for; once placed, the Schedule has its days
  const inClass = held.find((s) => s.status === "paid");
  const more = {
    toCome,
    paysSeat: held.some((s) => s.status !== "cancelled" && paidBy(s, viewer.clerkId)),
    seatId: owed?.id ?? null,
    endsAt,
    firstAt:
      status === "trialing" &&
      plan?.current_period_end &&
      !(endsAt && Date.parse(endsAt) <= Date.parse(plan.current_period_end))
        ? plan.current_period_end
        : null,
    once: renewing && plan?.billing_term === "year",
    classWords: inClass ? classWords(inClass.program_id ?? null) : null,
  };

  const proCustomer = paysPlan && !placeholder ? planCustomer : null;
  const paidPlan = proCustomer ? [proCustomer] : [];
  const paidSeats = held.filter((s) => paidBy(s, viewer.clerkId)).map((s) => s.stripe_customer_id!);
  if (seatFirst)
    return {
      status: null,
      renewing,
      customerId: seat.stripe_customer_id,
      placeholder: false,
      payer: paidBy(seat, viewer.clerkId),
      paid: [...new Set([...paidSeats, ...paidPlan])],
      proCustomer,
      ...more,
    };
  return {
    status,
    renewing,
    customerId: planCustomer,
    placeholder,
    payer: paysPlan,
    paid: [...new Set([...paidPlan, ...paidSeats])],
    proCustomer,
    ...more,
  };
}
