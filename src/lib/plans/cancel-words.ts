// Canceling a Cohort seat or a Private package before it starts (founder, 2027-01-01: "Keep $95 once Pro has
// opened. Cancel earlier: everything back."). The day is the one the seat really opens on (cohort-opening.ts),
// in Central, never worked out here. One place, so the payment page, Reserve, the emails, the Terms, the Refunds
// page, the FAQ and the assistants say the same. The score guarantee is another rule. Pure, safe on the client.
import {
  CANCEL_KEEPS,
  CONTACT,
  DEPOSIT_OPENS,
  FULL_OPENS,
  MARCH_PROGRAM,
  PRO_PLAN,
  formatPrice,
} from "@/lib/marketing/offer";
import { openingDay, seatOpeningNow, type SeatWaits } from "./cohort-opening";

const KEPT = formatPrice(CANCEL_KEEPS);
const PRO = PRO_PLAN.name;

/** On every Cohort and Private checkout sold on this rule (its metadata, stripe/client.ts): what is kept, in
 *  dollars. A payment without it was sold before the rule and keeps the words it was sold with. */
export const CANCEL_TERMS = { cancelKeeps: String(CANCEL_KEEPS) } as const;
export const soldWithCancelRule = (metadata: Readonly<Record<string, string>> | null | undefined) =>
  !!metadata?.cancelKeeps;

export const HOW_TO_CANCEL = `To cancel, write to ${CONTACT.billing}.`;

/** One seat's own words, before it is paid and in its receipt. `full`: paid in full, not with the deposit. */
export function cancelSeatWords(
  opening: { open: true } | ({ open: false } & SeatWaits),
  full: boolean
) {
  const kept = full
    ? `${KEPT} is kept and you get the rest back`
    : `the ${formatPrice(MARCH_PROGRAM.depositAmount)} deposit is kept`;
  if (opening.open)
    return `${PRO} opens right away with this seat. If you cancel before the first class, ${kept}.`;
  const before = (full ? FULL_OPENS : DEPOSIT_OPENS).before;
  return opening.at
    ? `Free to cancel before ${openingDay(opening.at)}, when ${PRO} opens. From that day until the first class, ${kept}.`
    : `Free to cancel until ${PRO} opens, ${before}. From that day until the first class, ${kept}.`;
}

/** The same for a seat not bought yet, from its first class day (null: not decided yet). */
export const cancelSeatBefore = (startDay: string | null, full: boolean, now = new Date()) =>
  cancelSeatWords(seatOpeningNow(startDay, full, now), full);

/** A Private package: Pro opens the day it is paid. */
export const CANCEL_PRIVATE = `${PRO} opens the day you pay. If you cancel before the first session, you get everything back except ${KEPT}.`;

/** The rule for the Cohort with no seat in mind: the FAQ, the Refunds page, the Terms and the assistants. */
export const CANCEL_COHORT = `Cancel before ${PRO} opens for your seat and you get everything back. From that day until the first class, Karman keeps ${KEPT}: a ${formatPrice(MARCH_PROGRAM.depositAmount)} deposit isn't refunded, and a family that paid ${formatPrice(MARCH_PROGRAM.price)} gets ${formatPrice(MARCH_PROGRAM.price - CANCEL_KEEPS)} back. ${PRO} opens ${DEPOSIT_OPENS.before} with the deposit and ${FULL_OPENS.before} when you pay in full. If that day has already passed when you pay, it opens right away, so the ${KEPT} is kept from the start.`;
/** A purchase from before this rule. */
export const CANCEL_EARLIER = `A seat or a package sold before this rule keeps the terms it was sold with: its receipt email doesn't mention the ${KEPT}, and a deposit for it is refunded in full before the first class.`;
