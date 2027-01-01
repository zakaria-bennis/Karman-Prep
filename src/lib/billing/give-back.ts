// What to give back for a Cohort seat or a Private package canceled before its first class or session (founder,
// 2027-01-01): everything until the day Pro opens for it; from that day on Karman keeps the deposit's amount.
// Pure, safe anywhere. The founder makes the refund himself in Stripe.
import { MARCH_PROGRAM } from "@/lib/marketing/offer";
import type { Share } from "./seat-canceled";

/** One payment as Stripe holds it, in cents. */
export interface Paid {
  id: string;
  what: string;
  cents: number;
  refunded: number;
}

/** What is kept comes out of the first payment with money left in it; the rest goes back from the payment it
 *  was made with. Money already given back is never counted twice. */
export function giveBack(
  payments: readonly Paid[],
  proOpen: boolean
): { payments: Share[]; keptCents: number } {
  const keep = proOpen ? MARCH_PROGRAM.depositAmount * 100 : 0;
  let toKeep = keep;
  const shares = payments.map(({ id, what, cents, refunded }) => {
    const left = Math.max(0, cents - refunded);
    const kept = Math.min(left, toKeep);
    toKeep -= kept;
    return { id, what, cents, back: left - kept };
  });
  return { payments: shares, keptCents: keep - toKeep };
}

export const backTotal = (shares: readonly Share[]): number =>
  shares.reduce((n, p) => n + p.back, 0);
