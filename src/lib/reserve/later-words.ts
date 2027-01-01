// The payments that follow a deposit, as the payment page, the paid page and the parent's seat say them: how many, on
// which days, and how much each. Pure.
import { installmentDates } from "@/lib/admin/money/ledger";
import { CONTACT, MARCH_PROGRAM as MP, formatPrice } from "@/lib/marketing/offer";
import { DEPOSIT_BACK } from "@/lib/plans/opening-words";
import { RESERVE } from "@/lib/marketing/reserve-copy";

const W = RESERVE.payPage;

/** "on March 1, March 15, and March 29"; "every two weeks" when the class has no days yet. */
const daysWords = (days: number[]) =>
  days.length
    ? `on ${new Intl.ListFormat("en-US").format(
        days.map((d) =>
          new Date(d).toLocaleDateString("en-US", {
            ...{ month: "long", day: "numeric", timeZone: "America/Chicago" },
          })
        )
      )}`
    : "every two weeks";

/** Counted from the day of the deposit, on the rule Stripe takes them by (installment-schedule.ts). */
export function laterPayments(paidAt: string | null, programId: string | null) {
  const days = installmentDates(paidAt ? Date.parse(paidAt) : Date.now(), programId);
  return {
    label: W.later
      .replace("{count}", String(MP.installments.count))
      .replace("{days}", daysWords(days)),
    each: W.each.replace("{each}", formatPrice(MP.installments.amount)),
  };
}

/** In one line, those still to come; null once the last day has passed or nothing more is taken. */
export function stillToCome(paidAt: string | null, programId: string | null, now = Date.now()) {
  const ahead = installmentDates(paidAt ? Date.parse(paidAt) : now, programId).filter(
    (d) => d > now
  );
  if (!ahead.length) return null;
  const many = ahead.length === 1 ? "1 payment" : `${ahead.length} payments`;
  return `${many} of ${formatPrice(MP.installments.amount)} to come, ${daysWords(ahead)}.`;
}

/** For the family that pays, wherever the portal shows the seat (2027-01-01: nothing said how). `deposit`: payments are
 *  still to come after it. */
export const cancelSeat = (deposit: boolean) =>
  `To cancel the seat, email ${CONTACT.billing}.${deposit ? ` ${DEPOSIT_BACK}` : ""}`;
