// ============================================================
// The free month (founder, 2026-12-30: "Give the free month"): a Cohort seat paid in full at once gives the
// student Pro for one more month (FULL_PAYMENT, offer.ts) after the Cohort ends with its SAT. It is plain
// Pro, with no class, chat or guarantee time; nothing renews and nothing is charged.
//   Worked out from the purchase each time the plan is read, like the SAT itself (cohort-sat.ts): a seat given
// back has no grant and so no month, and one moved to a later SAT moves its month. Pure, safe anywhere.
// ============================================================
import { FULL_PAYMENT } from "@/lib/marketing/offer";
import type { DepositSeats } from "./cohort-opening";
import type { CohortSats } from "./cohort-sat";
import type { PlanSource } from "./plan-data";
import { isPurchaseAccessOpen, purchaseAccessEndsAt } from "./purchase-access";

/** Every deposit paid from this day on has its own row (cohort-deposits.ts); a payment page opened before
 *  those terms was gone by then. So a seat paid on Stripe since, with no row, was paid in full. */
const DEPOSITS_KEPT_SINCE = Date.parse("2026-12-30T12:00:00Z");

/** Whether a Cohort purchase was the whole price in one payment. A seat reserved on the site says so itself.
 *  One bought signed in has no reservation: it is a deposit if it has a deposit's row, and before those rows
 *  were kept it cannot be told, so it counts as a deposit. */
export function paidAtOnce(
  purchase: { sourceRef: string | null; startsAt: string },
  seats: Pick<CohortSats, "payments">,
  deposits: DepositSeats = {}
): boolean {
  const ref = purchase.sourceRef;
  if (!ref || deposits[ref]) return false;
  const said = seats.payments?.[ref];
  if (said !== undefined) return said === "full";
  return ref.startsWith("cs_") && Date.parse(purchase.startsAt) >= DEPOSITS_KEPT_SINCE;
}

/** Whether these sources are the free month: Pro is never a purchase of its own. */
export const onFreeMonth = (sources: readonly Pick<PlanSource, "kind" | "planId">[] = []) =>
  sources.some((s) => s.kind === "purchase" && s.planId === FULL_PAYMENT.plan);

/** The same day of the month, `months` later; the month's last day when it is shorter. */
export function monthsAfter(day: string, months: number): string {
  const [y, m, d] = day.split("-").map(Number);
  const last = new Date(Date.UTC(y, m + months, 0)).getUTCDate();
  return new Date(Date.UTC(y, m - 1 + months, Math.min(d, last))).toISOString().slice(0, 10);
}

/** When the free Pro of the seats paid in full ends, from the SAT days they ended with; null when there is
 *  none now. Two seats that ended together give their months one after the other. */
export function freeMonthEndsAt(satDays: readonly string[], now: Date): string | null {
  let until: string | null = null;
  for (const day of [...satDays].sort())
    until = monthsAfter(until && until > day ? until : day, FULL_PAYMENT.proMonths);
  return until && isPurchaseAccessOpen(until, now) ? purchaseAccessEndsAt(until) : null;
}
