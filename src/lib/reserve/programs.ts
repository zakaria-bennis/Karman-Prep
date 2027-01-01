// The cohorts a family can reserve a seat in today: each is named by the SAT it ends on, and one whose
// registration has closed is no longer offered. Dates and ids: offer.ts. The clock: src/lib/dates.
import { pageExpiry } from "@/lib/checkout/sale-window";
import { endOfCentralDay } from "@/lib/dates/test-day";
import { MARCH_PROGRAM, NEXT_PROGRAMS, NOT_RUNNING } from "@/lib/marketing/offer";

export interface OpenProgram {
  id: string;
  /** "March 6": the SAT the cohort ends on. */
  sat: string;
  /** "2027-03-06": the same SAT as a date. */
  satDate: string;
  /** "March": that SAT's month, which is how the form names the cohort. */
  month: string;
  /** "the week of January 4, 2027" */
  starts: string;
  startDate: string;
  /** "2026-12-28": the last day registration is open, through midnight Central. */
  closeDay: string;
}

const DAY = 864e5;

/** The answer for a family that has not settled on an SAT date: the seat is held and the date is agreed
 *  with them afterwards. */
export const UNDECIDED = "undecided";

/** The class and the way of paying that a seat's checkout was made for (its metadata, stripe/client.ts).
 *  A family that went back and changed their answers can still pay on the older page: what they paid for
 *  is what the seat becomes. */
export function seatPaidFor(metadata: Readonly<Record<string, string>> | null | undefined): {
  program_id?: string;
  payment_option?: "full" | "installments";
} {
  const { programId, term } = metadata ?? {};
  const known = programId === UNDECIDED || allPrograms().some((p) => p.id === programId);
  return {
    ...(known ? { program_id: programId } : {}),
    ...(term === "full" || term === "installments" ? { payment_option: term } : {}),
  };
}

/** "March 6" for 2027-03-06: a calendar day, so no time zone can move it. */
export function satLabel(day: string): string {
  return new Date(`${day}T12:00:00Z`).toLocaleDateString("en-US", {
    month: "long",
    day: "numeric",
    timeZone: "UTC",
  });
}

/** "the week of March 1, 2027": a program's start, with its year when the words lack it. */
export const withYear = (words: string, day: string) =>
  words.includes(day.slice(0, 4)) ? words : `${words}, ${day.slice(0, 4)}`;

/** Registration closes one week before the first class (founder, 2026-11-11). */
export const closeDayOf = (startDate: string) =>
  new Date(Date.parse(`${startDate}T12:00:00Z`) - 7 * DAY).toISOString().slice(0, 10);

/** Every cohort in offer.ts, open or not, running or not, in order. */
export function allPrograms(): OpenProgram[] {
  return [MARCH_PROGRAM, ...NEXT_PROGRAMS].map((p) => ({
    id: p.id,
    sat: satLabel(p.satDate),
    satDate: p.satDate,
    month: satLabel(p.satDate).split(" ")[0],
    starts: p.startLabel,
    startDate: p.startDate,
    closeDay: closeDayOf(p.startDate),
  }));
}

/** Whether a seat's class is one that will not run (offer.ts): nothing more is charged for it, and no
 *  email names its first day. */
export const notRunning = (programId: string | null | undefined): boolean =>
  !!programId && NOT_RUNNING.includes(programId);

/** Every cohort that runs, its registration open or closed. */
export const runningPrograms = () => allPrograms().filter((p) => !notRunning(p.id));

/** The cohorts for the next three SATs (founder, 2026-11-14) whose registration is still open: through
 *  the close day, until midnight Central (founder, 2026-12-08). */
export function openPrograms(now: Date): OpenProgram[] {
  return runningPrograms()
    .filter((p) => now.getTime() < endOfCentralDay(p.closeDay).getTime())
    .slice(0, 3);
}

/** Whether a payment page may be opened now for a seat in this cohort, and when it stops taking
 *  payment: midnight Central after the close day; for a family not sure of the date yet, when the
 *  last cohort still open closes. Closed once none is open for it (founder, 2026-12-08). */
export function seatSale(programId: string, now: Date): ReturnType<typeof pageExpiry> {
  const open = openPrograms(now);
  const p = programId === UNDECIDED ? open.at(-1) : open.find((x) => x.id === programId);
  return p ? pageExpiry(endOfCentralDay(p.closeDay), now) : { open: false };
}
