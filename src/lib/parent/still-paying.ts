import "server-only";
/*
 * Running plans this account pays for whose student is not connected to it: a parent who paid and was then
 * disconnected, by either side, or who paid through a student's link and never connected. The card goes on being
 * charged, so the parent portal's Account lists them with Stripe's page to cancel (2027-01-01). Who pays is
 * isPayer's rule (src/lib/billing-portal/stripe.ts): the customer made for this account, or billed to its email.
 * Nothing of the student but the first name.
 */
import { LIVE_SUBSCRIPTION_STATUSES } from "@/lib/billing/subscription-pick";
import { PRO_TERMS, formatPrice } from "@/lib/marketing/offer";
import { seatEndOf } from "./billing";
import { untypedAdmin, type UntypedAdmin } from "@/lib/school/db";

export interface StillPaying {
  /** The plan's row, which billing opens with. */
  id: string;
  studentFirstName: string | null;
  planId: string | null;
  /** The next payment, or the last day when the plan already ends. */
  at: string | null;
  ends: boolean;
  /** The day a waiting Cohort seat ends a plan that still has a payment before it. */
  until: string | null;
  /** What the next payment will be; null when none comes. */
  amount: string | null;
}
type Viewer = { clerkId: string; email: string | null };

/** Stripe's customers made for the account or billed to its email. */
export async function customersOf(viewer: Viewer): Promise<string[]> {
  const { stripe } = await import("@/lib/integrations/stripe/client");
  const quoted = (s: string) => `'${s.replace(/[\\']/g, "\\$&")}'`;
  const ask = (query: string) => stripe.customers.search({ query, limit: 100 });
  const email = viewer.email?.trim();
  const found = await Promise.all([
    ask(`metadata['userId']:${quoted(viewer.clerkId)}`),
    ...(email ? [ask(`email:${quoted(email)}`)] : []),
  ]);
  // isPayer's own rule on every answer: a search that gives too much never shows a stranger's plan
  const own = (c: { email: string | null; metadata?: Record<string, string> | null }) =>
    c.metadata?.userId === viewer.clerkId ||
    (!!email && c.email?.trim().toLowerCase() === email.toLowerCase());
  return [...new Set(found.flatMap((r) => r.data.filter(own).map((c) => c.id)))];
}

/** The next payment, at the new length's price when a change of length waits for it. */
export const nextPaymentOf = async (id: string, price: number) => {
  const { stripe } = await import("@/lib/integrations/stripe/client");
  const { nextTermOf } = await import("@/lib/portal/next-term");
  const sub = await stripe.subscriptions.retrieve(id).catch(() => null);
  const changed = sub && nextTermOf(sub, "");
  if (changed) return formatPrice(PRO_TERMS.find((t) => t.term === changed)!.price);
  return (await import("@/lib/billing/next-payment")).nextPayment(id, price);
};

/** A failed read throws: "nothing" would hide a plan that goes on charging. */
export async function stillPaying(
  viewer: Viewer,
  linkedClerkIds: string[],
  db: UntypedAdmin = untypedAdmin(),
  customers: (viewer: Viewer) => Promise<string[]> = customersOf,
  next: (subscriptionId: string, price: number) => Promise<string> = nextPaymentOf,
  seatEnd: typeof seatEndOf = seatEndOf
): Promise<StillPaying[]> {
  const mine = await customers(viewer);
  if (!mine.length) return [];
  const { data, error } = await db
    .from("subscriptions")
    .select(
      "id, user_id, plan_id, status, billing_term, stripe_subscription_id, current_period_end, cancel_at, cancel_at_period_end, created_at"
    )
    .in("stripe_customer_id", mine)
    .in("status", [...LIVE_SUBSCRIPTION_STATUSES]);
  if (error) throw error;
  type Row = {
    id: string;
    user_id: string;
    plan_id: string | null;
    billing_term: string | null;
    stripe_subscription_id: string | null;
    current_period_end: string | null;
    cancel_at: string | null;
    cancel_at_period_end: boolean | null;
    created_at: string | null;
  };
  const rows = ((data ?? []) as Row[]).filter(
    (r) => r.user_id !== viewer.clerkId && !linkedClerkIds.includes(r.user_id)
  );
  if (!rows.length) return [];
  const names = await db
    .from("users")
    .select("clerk_id, first_name")
    .in(
      "clerk_id",
      rows.map((r) => r.user_id)
    );
  if (names.error) throw names.error;
  const first = new Map(
    ((names.data ?? []) as { clerk_id: string; first_name: string | null }[]).map((u) => [
      u.clerk_id,
      u.first_name,
    ])
  );
  return Promise.all(
    rows.map(async (r) => {
      // the 12 months are set to end from the start, and their one payment can still be ahead (the free days)
      const last =
        (await seatEnd(r.user_id, r)) ??
        r.cancel_at ??
        (r.cancel_at_period_end ? r.current_period_end : null);
      const ends =
        !!last && !(r.current_period_end && Date.parse(last) > Date.parse(r.current_period_end));
      const price = PRO_TERMS.find((t) => t.term === r.billing_term)?.price;
      return {
        id: r.id,
        studentFirstName: first.get(r.user_id) ?? null,
        planId: r.plan_id,
        at: ends ? last : r.current_period_end,
        ends,
        until: ends ? null : last,
        amount:
          ends || !price || !r.stripe_subscription_id
            ? null
            : await next(r.stripe_subscription_id, price),
      };
    })
  );
}
