// The class seats a Cohort student had (cohort_members), which classes they are held to, and what in their history
// is for the founder to weigh. The rules decide a claim alone only for a plain history: one taught purchase and one
// class seat, never moved and never put back. Anything else is counted for the rings as well as it can be, and Admin
// is told why it needs an eye (claim-rules.ts, needsEye). Pure.
import { centralDay } from "@/lib/dates/test-day";
import { sayDay } from "@/lib/pro-guarantee/words";

export interface Seat {
  cohortId: string;
  /** The SAT that class ends on. */
  satDay: string | null;
  joinedAt: string | null;
  leftAt: string | null;
}

/** The purchase the guarantee is about. */
export interface Program {
  /** The SAT its claim follows. */
  satDay: string | null;
  boughtAt: string;
  /** The SAT of the program before it: what came by then is that one's. */
  after?: string | null;
}

const day = (iso: string) => centralDay(new Date(iso));

/** Whether a class is this student's: they sat in it then, or were marked before the day their seat now carries,
 *  so they had one earlier. A mark made later says nothing: it was made for everyone in the class that day. */
export function isTheirs(
  seat: { joinedAt: string | null; leftAt?: string | null },
  startsAt: string,
  markedAt?: string | null
): boolean {
  const at = Date.parse(startsAt);
  if (seat.leftAt && at >= Date.parse(seat.leftAt)) return false;
  if (!seat.joinedAt) return true;
  const joined = Date.parse(seat.joinedAt);
  return at >= joined || (!!markedAt && Date.parse(markedAt) < joined);
}

interface ClassOf {
  id: string;
  cohort_id: string;
  scheduled_start: string;
  status: string | null;
}

/** The classes that count, how many went by before the student was given their seat, when their class first met, and
 *  what the founder should know of their seats (nothing, for a plain history). */
export function classesSatIn<T extends ClassOf>(
  seats: readonly Seat[],
  classes: readonly T[],
  /** When each class was marked for this student, by its id. */
  markedAt: ReadonlyMap<string, string | null>,
  program?: Program | null
): { mine: T[]; before: number; firstAt: string | null; eye: string[] } {
  // a class whose SAT had come by the day this was bought is an earlier program's, as for its claim (claim-window.ts)
  const bought = program ? day(program.boughtAt) : "";
  const inOrder = [...seats].sort(
    (a, b) => Date.parse(a.joinedAt ?? "2000-01-01") - Date.parse(b.joinedAt ?? "2000-01-01")
  );
  const within = classes.filter((c) => {
    const on = day(c.scheduled_start);
    return !(program?.after && on <= program.after) && !(program?.satDay && on > program.satDay);
  });
  const seatOf = new Map(
    seats.filter((s) => !s.satDay || s.satDay > bought).map((s) => [s.cohortId, s])
  );
  const theirs = (c: T) => {
    const seat = seatOf.get(c.cohort_id);
    return !!seat && isTheirs(seat, c.scheduled_start, markedAt.get(c.id));
  };
  const first = inOrder.find((s) => seatOf.has(s.cohortId));
  const met = within.filter((c) => c.cohort_id === first?.cohortId && c.status !== "cancelled");
  const early = met.filter(
    (c) => !!first?.joinedAt && Date.parse(c.scheduled_start) < Date.parse(first.joinedAt)
  );
  const eye: string[] = [];
  const moves = inOrder.slice(1).flatMap((s) => (s.joinedAt ? [sayDay(day(s.joinedAt))] : []));
  if (seats.length > 1) eye.push(`moved classes on ${moves.join(" and ")}`);
  else if (first?.leftAt && (!first.satDay || day(first.leftAt) < first.satDay))
    eye.push(`taken out of their class on ${sayDay(day(first.leftAt))}`);
  // one row a class: a seat given back carries the new day, and the old one is gone
  if (
    first?.joinedAt &&
    early.some(
      (c) =>
        Date.parse(markedAt.get(c.id) ?? "") < Date.parse(first.joinedAt!) ||
        (program && Date.parse(c.scheduled_start) > Date.parse(program.boughtAt))
    )
  )
    eye.push(
      `seat dates from ${sayDay(day(first.joinedAt))}, after classes they had paid for or sat in`
    );
  return {
    mine: within.filter(theirs),
    before: early.filter((c) => !theirs(c)).length,
    firstAt:
      met.map((c) => c.scheduled_start).sort((a, b) => Date.parse(a) - Date.parse(b))[0] ?? null,
    eye,
  };
}
