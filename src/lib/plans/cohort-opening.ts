// ============================================================
// When a Cohort seat opens: held with the deposit, two weeks before the first class (founder, 2026-12-28);
// paid in full, a month before it (founder, 2026-12-30). Worked out from the student's class
// each time the plan is read, so a class that moves before the opening moves it. The moment is kept too, and
// once it has come the seat stays open, whatever the class does after. Only a seat sold on these terms has a
// row (cohort-deposits.ts); every other seat is open from the start. With no class day settled a seat waits, however
// it was paid: opening it then would give Pro for as long as no date is chosen.
// Pure, safe anywhere.
// ============================================================
import {
  DEPOSIT_OPENS,
  FULL_OPENS,
  MARCH_PROGRAM,
  NEXT_PROGRAMS,
  NOT_RUNNING,
} from "@/lib/marketing/offer";
import { centralDay, dayOf, endOfCentralDay } from "@/lib/dates/test-day";

/** On every Cohort checkout made now (its metadata, stripe/client.ts). */
export const SEAT_TERMS = { opens: "month-or-two-weeks-before" } as const;
/** On a deposit checkout made from 2026-12-28 until those terms: paid up, its seat opens at once, as it was sold.
 *  A payment page opened before can still be paid. */
export const DEPOSIT_TERMS = { opens: "two-weeks-before" } as const;

const DAY = 86_400_000;
const PROGRAMS = [MARCH_PROGRAM, ...NEXT_PROGRAMS].filter((p) => !NOT_RUNNING.includes(p.id));

/** A seat, as its opening needs it. */
export interface DepositSeat {
  /** Paid in full, at once or by every installment since. */
  paidInFull: boolean;
  /** Sold on SEAT_TERMS: paid in full, it opens a month before class. Without it, at once. */
  monthWhenFull: boolean;
  /** The first class day (YYYY-MM-DD); null while no class is settled. */
  startDay: string | null;
  /** The opening as it was last kept (ISO, keepOpenings); null before a day is known. */
  opensAt: string | null;
}
/** The deposits sold on these terms, by the grant's `source_ref`. */
export type DepositSeats = Readonly<Record<string, DepositSeat>>;

/** A class the student is in now (left_at empty). */
export interface SeatClass {
  id: string;
  satDate: string | null;
  joinedAt: string;
  /** Its first session not cancelled, past or to come; null before any is on the calendar. */
  firstSession: string | null;
}

/** The first-class day of a cohort in offer.ts; null for one not settled, or that does not run. `kept`:
 *  the day it was sold with, for a cohort offer.ts no longer lists. */
export const programStartDay = (
  programId: string | null | undefined,
  kept: string | null = null
): string | null =>
  programId && NOT_RUNNING.includes(programId)
    ? null
    : (PROGRAMS.find((p) => p.id === programId)?.startDate ?? kept);

const shift = (day: string, days: number) =>
  new Date(Date.parse(`${day}T12:00:00Z`) + days * DAY).toISOString().slice(0, 10);

/** The class a deposit is for: the one it named, one ending on its cohort's SAT, or one the student was
 *  placed in since. An earlier cohort's class, still open on the account, is not it. */
export function seatClassOf<T extends Pick<SeatClass, "id" | "satDate" | "joinedAt">>(
  deposit: { programId: string | null; cohortId: string | null; paidAt: string },
  classes: readonly T[]
): T | null {
  const sat = PROGRAMS.find((p) => p.id === deposit.programId)?.satDate;
  const own = classes.filter(
    (c) =>
      c.id === deposit.cohortId ||
      (!!sat && dayOf(c.satDate) === sat) ||
      Date.parse(c.joinedAt) >= Date.parse(deposit.paidAt)
  );
  return own.sort((a, b) => Date.parse(b.joinedAt) - Date.parse(a.joinedAt))[0] ?? null;
}

/** The first class day of a deposit's seat: its class's once the student is in one, else its cohort's. A
 *  cohort is named by the week it starts (offer.ts), so a first session inside that week keeps the day
 *  the family was told. */
export function seatStartDay(
  deposit: { programId: string | null; startDay: string | null },
  placed: SeatClass | null
): string | null {
  const sold = programStartDay(deposit.programId, deposit.startDay);
  if (!placed) return sold;
  const week = PROGRAMS.find((p) => p.satDate === dayOf(placed.satDate))?.startDate ?? sold;
  if (!placed.firstSession) return week;
  const first = centralDay(new Date(placed.firstSession));
  return week && first >= week && first < shift(week, 7) ? week : first;
}

/** The same day of the month before: March 1 gives February 1, and March 31 the last of February. */
function monthBefore(day: string): string {
  const [y, m, d] = day.split("-").map(Number);
  const month = m - 1 - FULL_OPENS.monthsBefore;
  const last = new Date(Date.UTC(y, month + 1, 0)).getUTCDate();
  return new Date(Date.UTC(y, month, Math.min(d, last))).toISOString().slice(0, 10);
}

/** The moment a seat opens: the start of the Central day two weeks before the first class, or a month before
 *  it when paid in full. Null while the day is not known. */
export function opensOn(startDay: string | null, full = false): Date | null {
  const day = dayOf(startDay);
  if (!day) return null;
  const opens = full ? monthBefore(day) : shift(day, -DEPOSIT_OPENS.daysBefore);
  return endOfCentralDay(shift(opens, -1));
}

/** When a seat that is not open yet opens. `at` is null while its class has no day; `full` when it is paid in
 *  full. */
export type SeatWaits = { at: string | null; full?: true };

/** Whether a seat is open now, and if not, when it opens (null: not known yet). */
export function openingOf(
  seat: DepositSeat | undefined,
  now: Date
): { open: true } | ({ open: false } & SeatWaits) {
  if (!seat || (seat.paidInFull && !seat.monthWhenFull)) return { open: true };
  // it has opened: it stays open
  if (seat.opensAt && Date.parse(seat.opensAt) <= now.getTime()) return { open: true };
  const at = opensOn(seat.startDay, seat.paidInFull);
  if (at && at.getTime() <= now.getTime()) return { open: true };
  return {
    open: false,
    at: at?.toISOString() ?? null,
    ...(seat.paidInFull ? { full: true as const } : {}),
  };
}

/** When a seat paid for now would open, by how it is paid and its first class day. */
export const seatOpeningNow = (startDay: string | null, full: boolean, now = new Date()) =>
  openingOf({ paidInFull: full, monthWhenFull: true, startDay, opensAt: null }, now);

/** The day (ISO) an open seat's Pro opened: its opening, or when it was paid if that came later. */
export function openedAt(seat: DepositSeat | undefined, paidAt: string, now: Date): string {
  const kept = seat?.opensAt ? new Date(seat.opensAt) : null;
  const at = seat ? (kept ?? opensOn(seat.startDay, seat.paidInFull && seat.monthWhenFull)) : null;
  return at && at.getTime() <= now.getTime() && at.getTime() > Date.parse(paidAt)
    ? at.toISOString()
    : paidAt;
}

/** "February 15": the opening day in Central, the clock it is counted in. */
export const openingDay = (at: string): string =>
  new Date(at).toLocaleDateString("en-US", {
    month: "long",
    day: "numeric",
    timeZone: "America/Chicago",
  });
