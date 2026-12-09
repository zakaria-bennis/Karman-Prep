// ============================================================
// When a sale stops (founder, 2026-12-08). A Private package or extra hours are sold only while the
// student's SAT date is still ahead in Central (src/lib/dates/test-day.ts): from midnight Central as
// the SAT day starts, nothing is sold for it. A cohort seat is sold through its registration's close
// day, until midnight Central. With no SAT date a package is sold as before (founder's call, asked).
//
// How long access lasts is not this file: src/lib/plans/purchase-access.ts (noon UTC the day after the
// SAT, founder, 2026-11-08).
//
// A Stripe payment page opened before the cutoff could be paid long after it, so each one is made to
// expire at the cutoff. Stripe's limit, read in its API reference on 2026-12-08
// (docs.stripe.com/api/checkout/sessions/create, `expires_at`): "It can be anywhere from 30 minutes
// to 24 hours after Checkout Session creation. By default, this value is 24 hours from creation."
// So a page is refused inside the last 30 minutes, and given no expiry of its own a day or more out.
// A bank payment already sent is not stopped by expiry: the check when the money is recorded is what
// catches it (D4). Pure, safe anywhere.
// ============================================================
import { endOfCentralDay, testDateOpen } from "@/lib/dates/test-day";

const MINUTE = 60_000;
const DAY = 24 * 60 * MINUTE;
/** Stripe's shortest expiry. */
export const SHORTEST_PAGE = 30 * MINUTE;
/** Stripe's longest expiry, and its default. */
export const LONGEST_PAGE = DAY;
/** A page is made a moment before Stripe checks its expiry: this keeps a page opened right at 30
 *  minutes inside Stripe's own limit. */
const STRIPE_MARGIN = MINUTE;

/** The moment a Private sale for this SAT stops: midnight Central as the SAT day starts. Null with no
 *  SAT date. */
export function packageSaleEnds(satDate: string | null | undefined): Date | null {
  if (!satDate) return null;
  const day = satDate.slice(0, 10);
  const before = new Date(Date.parse(`${day}T12:00:00Z`) - DAY).toISOString().slice(0, 10);
  return endOfCentralDay(before);
}

/** Whether a package or hours may be sold at `at` to a student with this saved SAT date. */
export const packageOnSale = (satDate: string | null | undefined, at: Date | number): boolean =>
  satDate ? testDateOpen(satDate, at) : true;

/** The moment a cohort seat stops being sold: midnight Central after the close day. */
export const seatSaleEnds = (closeDay: string): Date => endOfCentralDay(closeDay);

/** Whether a payment page may be opened now for a sale that ends at `ends`, and the expiry to give it
 *  (Unix seconds; none when the sale runs a day or more past now). */
export function pageExpiry(
  ends: Date | null,
  now: Date
): { open: false } | { open: true; expiresAt?: number } {
  if (!ends) return { open: true };
  const left = ends.getTime() - now.getTime();
  if (left < SHORTEST_PAGE) return { open: false };
  if (left >= LONGEST_PAGE) return { open: true };
  const at = Math.max(ends.getTime(), now.getTime() + SHORTEST_PAGE + STRIPE_MARGIN);
  return { open: true, expiresAt: Math.floor(at / 1000) };
}
