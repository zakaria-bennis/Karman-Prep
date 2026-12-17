/*
 * When a cohort class, or a reserved seat's program, has finished. Pure, safe anywhere: the Cohort
 * check (cohort-now.ts) and the admin Classes page (admin/portal) both read it.
 */
import { MARCH_PROGRAM, NEXT_PROGRAMS } from "@/lib/marketing/offer";

const DAY = 864e5;

/** Each program's last day: its start plus its weeks (offer.ts). */
const PROGRAM_ENDS: ReadonlyMap<string, string> = new Map(
  [MARCH_PROGRAM, ...NEXT_PROGRAMS].map((p) => [
    p.id,
    new Date(Date.parse(`${p.startDate}T00:00:00Z`) + MARCH_PROGRAM.weeks * 7 * DAY)
      .toISOString()
      .slice(0, 10),
  ])
);

/** A reserved seat's cohort has ended: its program's last day has passed. A seat for a cohort not yet
 *  settled ("undecided", or one this code does not know) has not. */
export function programEnded(programId: string | null, today: string): boolean {
  const end = programId ? PROGRAM_ENDS.get(programId) : undefined;
  return !!end && end < today;
}

/** A cohort that has finished: closed or archived by an admin, marked completed, or its SAT past. */
export function cohortEnded(
  c: {
    status?: string | null;
    sat_date?: string | null;
    ended_at?: string | null;
    archived_at?: string | null;
  },
  today: string
): boolean {
  return (
    !!c.ended_at ||
    !!c.archived_at ||
    c.status === "completed" ||
    (!!c.sat_date && c.sat_date.slice(0, 10) < today)
  );
}
