import "server-only";
/*
 * A Cohort paid for after its first class has begun carries no guarantee (founder, 2026-12-31: "No guarantee for
 * late joiners. They are told so before they pay."). It goes by the moment it was paid, never by the day the seat was
 * given or changed. The code says no only for a plain history and a payment that was told so: anything else is
 * counted as usual and the founder weighs it (claim-rules.ts, `eye`). Private has no first class to come after.
 */
import { LATEST_ON_AN_OPEN_PAGE } from "@/lib/checkout/sale-window";
import { centralDay } from "@/lib/dates/test-day";
import { MARCH_PROGRAM, NEXT_PROGRAMS } from "@/lib/marketing/offer";
import type { ClaimPurchase } from "@/lib/plans/claim-window";
import { depositRows } from "@/lib/plans/cohort-deposits";
import { sayDay } from "@/lib/pro-guarantee/words";
import type { UntypedAdmin } from "@/lib/school/db";

export interface Paid {
  at: string;
  /** Paid on Reserve, which closes a week before the first class and so never says it: never refused by the code. */
  reserved: boolean;
}

/** When a Cohort was paid. A reserved seat's plan starts the day it is claimed, which can be months later. */
export async function paidFor(
  db: UntypedAdmin,
  bought: Pick<ClaimPurchase, "ref" | "boughtAt">
): Promise<Paid> {
  const { ref, boughtAt } = bought;
  if (!ref) return { at: boughtAt, reserved: false };
  const own = ref.startsWith("reservation:") ? ref.slice("reservation:".length) : null;
  const [seat, [kept]] = await Promise.all([
    db
      .from("seat_reservations")
      .select("paid_at")
      .eq(own ? "id" : "stripe_checkout_session_id", own ?? ref)
      .maybeSingle(),
    depositRows([ref], db),
  ]);
  if (seat.error) throw new Error(`guarantee: the payment was not read: ${seat.error.message}`);
  const row = seat.data as { paid_at: string | null } | null;
  return { at: kept?.paid_at ?? row?.paid_at ?? boughtAt, reserved: row !== null };
}

/** Whether it was bought too late for the guarantee, and what the founder should know when that is not plain. */
export function boughtLate(input: {
  paid: Paid;
  /** Their class's first one that was not cancelled; null when none is on record. */
  firstAt: string | null;
  satDay: string | null;
  /** One taught purchase and one class seat, never moved. */
  plain: boolean;
}): { late: boolean; eye: string[] } {
  const { paid, firstAt, satDay, plain } = input;
  const day = centralDay(new Date(paid.at));
  const inTime = { late: false, eye: [] };
  if (!firstAt) {
    const week = [MARCH_PROGRAM, ...NEXT_PROGRAMS].find((p) => p.satDate === satDay)?.startDate;
    return week && day < week
      ? inTime
      : { late: false, eye: [`paid on ${sayDay(day)}, and no first class is on record`] };
  }
  const after = Date.parse(paid.at) - Date.parse(firstAt);
  if (after < 0) return inTime;
  // a payment page opened just before the class did not say it, and can still be paid for a few minutes
  if (plain && !paid.reserved && after > LATEST_ON_AN_OPEN_PAGE) return { late: true, eye: [] };
  return {
    late: false,
    eye: [
      `paid on ${sayDay(day)}, after the first class of ${sayDay(centralDay(new Date(firstAt)))} had begun`,
    ],
  };
}
