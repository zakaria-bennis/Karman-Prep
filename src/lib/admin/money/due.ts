// What is still to be charged, for the Due tab.
import { MARCH_PROGRAM } from "@/lib/marketing/offer";
import { installmentDates, type RawPurchase } from "./ledger";

const DAY = 86_400_000;

/** Cohort payments that come in the next `days` days, soonest first. A seat that was taken back owes nothing. */
export function installmentsDue(
  purchases: readonly RawPurchase[],
  now: number,
  days = 60
): Array<{ userId: string; at: number }> {
  return purchases
    .filter(
      (p) => p.planId === "cohort" && p.payment === "installments" && p.refundedCents === undefined
    )
    .flatMap((p) =>
      installmentDates(Date.parse(p.createdAt), p.programId)
        .filter((at) => at >= now && at <= now + days * DAY)
        .map((at) => ({ userId: p.userId, at }))
    )
    .sort((a, b) => a.at - b.at);
}

export const INSTALLMENT = MARCH_PROGRAM.installments.amount;

/** Whether a plan charges again when its period ends: a 12-month plan is one payment, and a canceled one
 *  stops. */
export const chargesAgain = (s: {
  billing_term: string | null;
  cancel_at_period_end: boolean | null;
  cancel_at: string | null;
  current_period_end: string | null;
}): boolean =>
  s.billing_term !== "year" &&
  !s.cancel_at_period_end &&
  !(
    s.cancel_at &&
    s.current_period_end &&
    Date.parse(s.cancel_at) <= Date.parse(s.current_period_end)
  );
