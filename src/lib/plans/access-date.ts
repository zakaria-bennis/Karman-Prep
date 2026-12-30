// ============================================================
// The date a purchase's access follows when it has no class of its own: Private hours, and a Cohort seat
// with no class yet (founder, 2026-12-28: "One move, then ask us. The student moves the date once. After
// that a move still saves, but Pro only goes on if you or the tutor agree.").
//
// - The first date is the one the student had when they bought, or the first they save after it.
// - One move to a later date counts by itself, when it is an SAT date (a PSAT date is saved and waits).
// - A later date after that is saved and used everywhere else at once, but access keeps the date it had
//   until the student's own tutor or an admin agrees to it.
// - An earlier date is always free, and never takes back access already given.
//
// Worked out on each read from the dates saved (sat-date-moves.ts), for each purchase from its own start.
// A student with nothing recorded yet keeps the date they have now as their first. Pure, safe anywhere.
// ============================================================
import { centralDay, savedTestDate } from "@/lib/dates/test-day";
import { isSatDate, realSatDate } from "@/lib/dates/upcoming-sat-dates";

/** One change of the student's next test date, oldest first in a list. */
export interface SatDateMove {
  /** YYYY-MM-DD; null: there was none. */
  from: string | null;
  /** YYYY-MM-DD; null: cleared. The same as `from` when somebody agreed to a date already saved. */
  to: string | null;
  /** The student's own tutor or an admin agreed to `to`. */
  agreed: boolean;
  /** When (ISO). */
  at: string;
}

export interface AccessDate {
  /** The date access follows (YYYY-MM-DD); null: none yet, so access is open. */
  day: string | null;
  /** The later date the student has now, which access does not follow until it is agreed to. */
  waiting: string | null;
}

export function accessDateOf(input: {
  /** The date on the account now (`users.sat_test_date`). */
  saved: string | null;
  moves: readonly SatDateMove[];
  /** When the purchase was made (ISO); null: unknown, so every move counts. */
  since: string | null;
  /** The far-off date moveLeft tries, which stands for any SAT date. */
  trial?: string;
}): AccessDate {
  const saved = input.saved?.slice(0, 10) ?? null;
  const since = input.since ? Date.parse(input.since) : NaN;
  const later = input.moves.filter((m) => Number.isNaN(since) || Date.parse(m.at) > since);
  const before = input.moves.length - later.length;
  const first = before ? input.moves[before - 1].to : later.length ? later[0].from : saved;

  let day = first;
  // a date already behind the student when they bought is not this purchase's first
  let settled = first !== null && (Number.isNaN(since) || first > centralDay(since));
  let moved = false;
  const save = (to: string | null, agreed: boolean) => {
    if (to === null) return;
    if (!settled || day === null) {
      day = to;
      settled = true;
      return;
    }
    // a date that was once listed a week off, put right, is no move
    if (realSatDate(to) === realSatDate(day)) day = to;
    else if (to > day && (agreed || (!moved && (isSatDate(to) || to === input.trial)))) {
      if (!agreed) moved = true;
      day = to;
    }
  };
  for (const m of later) save(m.to, m.agreed);
  // the account's own date has the last word: one saved without a record counts as a move
  if (saved !== (input.moves.at(-1)?.to ?? first)) save(saved, false);
  return { day, waiting: saved !== null && day !== null && saved > day ? saved : null };
}

/** Whether the student's one move to a later date is still theirs to make: null while they have no date yet
 *  (the first one saved is no move). Asked by trying a date past every other. */
export function moveLeft(input: Parameters<typeof accessDateOf>[0], now: Date): boolean | null {
  if (accessDateOf(input).day === null) return null;
  const [saved, at] = ["9999-12-31", now.toISOString()];
  const next = { from: input.saved, to: saved, agreed: false, at };
  return (
    accessDateOf({ ...input, saved, trial: saved, moves: [...input.moves, next] }).waiting === null
  );
}

/** The date still waiting for a yes, while it is today or ahead; else null. */
export const waitingDate = (access: AccessDate, now: Date | number): string | null =>
  savedTestDate(access.waiting, now);
