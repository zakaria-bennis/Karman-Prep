// Which classes a Cohort student is held to, from the seats they had (cohort_members). A student sits in one class
// at a time; a move closes the old seat and opens a new one, and each class counts for the time they sat in it, so a
// move neither erases a missed class nor adds one. Which classes a late student is held to is one line in offer.ts
// (LATE_STUDENT_CLASSES). Pure.
import { centralDay } from "@/lib/dates/test-day";
import { LATE_STUDENT_CLASSES } from "@/lib/marketing/offer";

export interface Seat {
  cohortId: string;
  /** The SAT that class ends on. */
  satDay: string | null;
  joinedAt: string | null;
  leftAt: string | null;
}

/** The purchase the guarantee is about: the SAT its class ends on, and when it was bought. */
export interface Program {
  satDay: string | null;
  boughtAt: string;
}

const day = (iso: string) => centralDay(new Date(iso));
const time = (iso: string | null) => (iso ? Date.parse(iso) : -Infinity);

/** The seats of one program, oldest first: the class it ends in, and each one the student moved out of before that
 *  class was over. A class finished earlier, or left before this program was bought, is another program's. */
export function seatsOf(seats: readonly Seat[], program?: Program | null): Seat[] {
  const bought = program ? day(program.boughtAt) : null;
  const mine = seats
    .filter((s) => !bought || !s.leftAt || day(s.leftAt) >= bought)
    .sort((a, b) => time(a.joinedAt) - time(b.joinedAt));
  let last = program?.satDay ? mine.findLastIndex((s) => s.satDay === program.satDay) : -1;
  if (last < 0) {
    // no class of that SAT: the latest one that was not over when this was bought
    const open = mine.filter((s) => !bought || !s.satDay || s.satDay > bought);
    const latest = [...open].sort((a, b) => (a.satDay ?? "").localeCompare(b.satDay ?? "")).at(-1);
    last = latest ? mine.indexOf(latest) : -1;
  }
  if (last < 0) return [];
  let first = last;
  const movedOut = (s: Seat) => !!s.leftAt && (!s.satDay || day(s.leftAt) < s.satDay);
  while (first > 0 && movedOut(mine[first - 1])) first--;
  return mine.slice(first, last + 1);
}

interface ClassOf {
  id: string;
  cohort_id: string;
  scheduled_start: string;
  status: string | null;
}

/** The classes that count: held while the student sat in that class, or with their tutor's mark that they were there.
 *  `before`: how many went by in their first class before they joined it. */
export function classesSatIn<T extends ClassOf>(
  seats: readonly Seat[],
  classes: readonly T[],
  present: ReadonlySet<string>
): { mine: T[]; before: number } {
  const first = seats[0];
  const late = (c: T, seat: Seat) =>
    Date.parse(c.scheduled_start) < time(seat.joinedAt) &&
    !(seat === first && LATE_STUDENT_CLASSES === "all");
  const mine = classes.filter((c) => {
    if (present.has(c.id)) return true;
    const seat = seats.find((s) => s.cohortId === c.cohort_id);
    if (!seat || late(c, seat)) return false;
    return !seat.leftAt || Date.parse(c.scheduled_start) < Date.parse(seat.leftAt);
  });
  const before = classes.filter(
    (c) =>
      first?.cohortId === c.cohort_id &&
      c.status !== "cancelled" &&
      !present.has(c.id) &&
      late(c, first)
  ).length;
  return { mine, before };
}
