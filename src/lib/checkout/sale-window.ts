// ============================================================
// When a sale stops (founder, 2026-12-08). A Private package or extra hours are sold only while the
// student's SAT date is still ahead in Central (src/lib/dates/test-day.ts): from midnight Central as
// the SAT day starts, nothing is sold for it. A cohort seat is sold through its registration's close
// day, until midnight Central. With no SAT date a package is sold as before (founder's call, asked).
//
// How long access lasts is not this file: src/lib/plans/purchase-access.ts (noon UTC the day after the
// SAT, founder, 2026-11-08). When a cohort seat stops being sold: seatSale in src/lib/reserve/programs.ts.
//
// A Stripe payment page opened before the cutoff could be paid long after it, so each one is made to
// expire at the cutoff. Stripe's limit, read in its API reference on 2026-12-08
// (docs.stripe.com/api/checkout/sessions/create, `expires_at`): "It can be anywhere from 30 minutes
// to 24 hours after Checkout Session creation. By default, this value is 24 hours from creation."
// So a page is refused inside the last 30 minutes, and given no expiry of its own a day or more out.
// A bank payment already sent is not stopped by expiry: the check when the money is recorded is what
// catches it (D4). Pure, safe anywhere.
// ============================================================
import { centralDay, endOfCentralDay, savedTestDatePassed } from "@/lib/dates/test-day";

const MINUTE = 60_000;
const DAY = 24 * 60 * MINUTE;
/** Stripe's shortest expiry. */
export const SHORTEST_PAGE = 30 * MINUTE;
/** Stripe's longest expiry, and its default. */
export const LONGEST_PAGE = DAY;
/** A page is made a moment before Stripe checks its expiry: this keeps a page opened right at 30
 *  minutes inside Stripe's own limit. */
const STRIPE_MARGIN = MINUTE;

/** How long past the first class a payment page opened before it may still be paid (firstClassExpiry), with a few
 *  minutes for the payment to reach us. */
export const LATEST_ON_AN_OPEN_PAGE = SHORTEST_PAGE + 5 * MINUTE;

/** The expiry of a Cohort's payment page opened before its first class: it closes as the class begins, since a page
 *  paid after that says the guarantee does not cover it (guarantee/first-class.ts). Stripe's shortest page may run up
 *  to half an hour past it. None a day or more before. */
export function firstClassExpiry(first: Date, now: Date): number | undefined {
  if (first.getTime() - now.getTime() >= LONGEST_PAGE) return undefined;
  return Math.floor(
    Math.max(first.getTime(), now.getTime() + SHORTEST_PAGE + STRIPE_MARGIN) / 1000
  );
}

/** The moment a sale for this SAT stops (a Private package, extra hours, or a Cohort seat paid in the
 *  app): midnight Central as the SAT day starts. Null with no SAT date. */
export function packageSaleEnds(satDate: string | null | undefined): Date | null {
  if (!satDate) return null;
  const day = satDate.slice(0, 10);
  const before = new Date(Date.parse(`${day}T12:00:00Z`) - DAY).toISOString().slice(0, 10);
  return endOfCentralDay(before);
}

/** Whether the SAT a sale ended for (`ends`, from packageSaleEnds) has passed: its day is over in
 *  Central. False on the SAT day itself and in the last minutes before it, when the sale has ended but
 *  the date is still the student's, so no "has passed" line may be shown then. */
export function saleDatePassed(ends: Date | null, now: Date | number): boolean {
  return ends !== null && savedTestDatePassed(centralDay(ends), now);
}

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

/** Whether Private hours are offered on a plan screen (the student's Plan, the parent's Account): "open"
 *  while the package sale runs (checkout's own window); "sat-date" (the line asking for the next SAT
 *  date) only once the SAT date has passed; "cohort" on the Cohort; "closed" on the SAT day itself and the half
 *  hour before it (no offer and no line), and when unsure (`cohort` null or `ends` undefined: not read). */
export function hoursOffer(
  cohort: boolean | null,
  ends: Date | null | undefined,
  now: Date
): "open" | "sat-date" | "cohort" | "closed" {
  if (cohort) return "cohort";
  if (cohort === null || ends === undefined) return "closed";
  if (pageExpiry(ends, now).open) return "open";
  return saleDatePassed(ends, now) ? "sat-date" : "closed";
}
