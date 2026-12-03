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
