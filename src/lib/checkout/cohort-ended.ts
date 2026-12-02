/*
 * When a cohort class has finished. Pure, safe anywhere: the Cohort check (cohort-now.ts) and the admin
 * Classes page (admin/portal/classes.ts) both read it.
 */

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
