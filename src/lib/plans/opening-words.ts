// What people are told about a Cohort seat that is not open yet: everything in Pro opens two weeks before the
// first class with the deposit (founder, 2026-12-28), and one month before it when paid in full (founder,
// 2026-12-30). Its day is null while the class has none (cohort-opening.ts, SeatWaits). One place, so the payment page, the emails
// and the portals say the same. Pure, safe on the client.
import { DEPOSIT_OPENS, FULL_OPENS, PRO_PLAN, PRO_TERMS } from "@/lib/marketing/offer";
import { openingDay, type SeatWaits } from "./cohort-opening";

const before = (seat: SeatWaits) => (seat.full ? FULL_OPENS : DEPOSIT_OPENS).before;

/** "on February 15, two weeks before the first class", or "two weeks before the first class". */
export const opensWhen = (seat: SeatWaits, words: string = before(seat)) =>
  seat.at ? `on ${openingDay(seat.at)}, ${words}` : words;

/** What becomes of the deposit, as the Refunds page has it. */
export const DEPOSIT_BACK = "The deposit is refunded in full if you cancel before the first class.";

/** Before paying for the seat. `fullNow`: paid in full, it would open today. */
export const seatPayWords = (seat: SeatWaits, fullNow = false) =>
  `Everything in Pro opens ${opensWhen(seat)}.${seat.full ? "" : ` Pay in full and it opens ${fullNow ? "right away" : "one month before"}. ${DEPOSIT_BACK}`}`;

/** Said to the student, in their portal: the bar on the Free plan, and Settings' plan. */
export const seatWaitsLine = (seat: SeatWaits) =>
  `Your Cohort opens ${opensWhen(seat, before(seat).replace("the first", "your first"))}.`;

/** Said to a parent, beside their student's plan. */
export const childWaitsLine = (seat: SeatWaits) => `Everything in Pro opens ${opensWhen(seat)}`;

/** "12-month Pro": a plan paid once, named so that a family knows which time it loses. */
export const YEAR_PRO = `${PRO_TERMS.find((t) => !t.renews)!.months}-month ${PRO_PLAN.name}`;

/** Paying for the seat stops no bill before it opens, and a trial becomes a paid plan meanwhile. Stripe takes the
 *  last of them for the days left only. */
const billed = (many = false) =>
  `${many ? "They're" : "It's"} billed as usual until then, including when a free trial ends. The last payment before then covers only the days left.`;

const kept = "Time already paid for after that day isn't refunded.";

/** The same plan while its one payment is still ahead: named, or a family reads "already paid" and $399 is taken. */
export const YEAR_UNPAID = `unpaid ${YEAR_PRO}`;
const yearBilled = (parents: boolean) =>
  `Its one payment is taken when the free trial ends, for the days left until the Cohort opens only. To pay nothing for it, ${parents ? "ask them to cancel it" : "cancel it"} before the trial ends.`;

/** A seat a parent paid for is on the student's account, and ends their plan, only once its link is opened (2027-01-01: said
 *  after paying only). */
const linkFirst = (student: string) =>
  ` All this counts once ${student} opens the seat's link. Until then the plan goes on and is billed as usual.`;

/** A Pro plan that goes on until the seat opens, said before the seat is paid. */
export const staysUntilLine = (
  names: readonly string[],
  student: string | null,
  /** Said to a student whose parent pays for the plan: only they can cancel it. */
  parents = false
) =>
  `${student ? `${student}'s` : parents ? "The" : "Your"} ${names.join(" and ")} ${names.length > 1 ? "plans" : "plan"}${parents ? " your parent pays for" : ""} ${names.length > 1 ? "stay on until the Cohort opens and end" : "stays on until the Cohort opens and ends"} that day. ${names.every((n) => n === YEAR_UNPAID) ? `${yearBilled(parents)} ` : names.every((n) => n === YEAR_PRO) ? "" : `${billed(names.length > 1)} `}${kept}${student ? linkFirst(student) : ""}`;

/** The same for a parent, when the student's plans cannot be named. */
export const ifStaysUntilLine = (firstName: string | null) =>
  `If ${firstName?.trim() || "your student"} already has a Pro plan, it stays on until the Cohort opens and ends that day. ${billed()} ${kept}${linkFirst(firstName?.trim() || "your student")}`;

/** Before paying for Pro while a Cohort seat waits to open: what becomes of the plan that day. */
export const proUntilCohortLine = (seat: SeatWaits, student: string | null, year: boolean) => {
  const opens = `${student ? `${student}'s` : "Your"} Cohort opens ${opensWhen(seat)}, and it includes everything in Pro.`;
  return year
    ? `${opens} This plan is one payment and keeps running for its 12 months.`
    : `${opens} This plan ends that day. The last payment before then covers only the days left. ${kept}`;
};

/** The same for a paid seat whose day to open has come, and whose link the student has not opened yet. */
export const proUntilClaimLine = (student: string | null, year: boolean) => {
  const opens = `${student ? `${student}'s` : "Your"} Cohort seat is paid, and it includes everything in Pro as soon as ${student ?? "you"} ${student ? "opens" : "open"} its link.`;
  return year
    ? `${opens} This plan is one payment and keeps running for its 12 months.`
    : `${opens} This plan ends then, so it isn't billed again. Any time left on it isn't refunded.`;
};
