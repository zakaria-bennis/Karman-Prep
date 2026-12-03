// The one rule for "this person's subscription" when a reader wants a single row. A person can hold
// several `subscriptions` rows (an ended Practice plan, then Pro), so a single-row read is wrong.
// Readers fetch the rows newest first (order created_at descending) and pass them here.

/** A renewing plan still running: paid, in a trial, or with a payment being retried. */
export const LIVE_SUBSCRIPTION_STATUSES: ReadonlySet<string> = new Set([
  "active",
  "trialing",
  "past_due",
]);

/** The newest live row, else the newest row, else null. `rows` must be newest first. */
export function pickSubscription<T extends { status: string | null }>(
  rows: readonly T[] | null | undefined
): T | null {
  const list = rows ?? [];
  return list.find((r) => LIVE_SUBSCRIPTION_STATUSES.has(r.status ?? "")) ?? list[0] ?? null;
}

/** The Stripe customer behind those rows: the picked row's, else the newest row that has one. */
export function pickStripeCustomer(
  rows: readonly { status: string | null; stripe_customer_id: string | null }[] | null | undefined
): string | null {
  return (
    pickSubscription(rows)?.stripe_customer_id ??
    (rows ?? []).find((r) => r.stripe_customer_id)?.stripe_customer_id ??
    null
  );
}
