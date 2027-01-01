import "server-only";
/* Whether a session past its end is over for good: its tutor ended it in Karman or closed the room, or has
   already said what became of it.
   Only for Join (bookings/join-window.ts): nothing is decided here. */
import type { SupabaseClient } from "@supabase/supabase-js";
import { runsOver } from "@/lib/bookings/join-window";
import { endedByTutor } from "./ended";
import { visitsOf } from "./read";
import { roomClosed } from "./rules";

type Row = {
  id: string;
  status: string;
  scheduled_start: string;
  recap_email_sent: boolean | null;
};
const COLUMNS = "id, status, scheduled_start, recap_email_sent";

/** One student's session, or a class by its group and its start, whose seats share one room. Throws when it could
 *  not be read. */
export async function closedForGood(
  d: SupabaseClient,
  of: { booking: string } | { cohort: string; start: string }
): Promise<boolean> {
  const asked = d.from("bookings").select(COLUMNS);
  const { data, error } = await ("booking" in of
    ? asked.eq("id", of.booking)
    : asked.eq("cohort_id", of.cohort).eq("scheduled_start", of.start).neq("status", "cancelled"));
  if (error) throw new Error(error.message);
  const rows = (data ?? []) as Row[];
  if (!rows.length) return "booking" in of;
  if ("booking" in of && (rows[0].status !== "scheduled" || rows[0].recap_email_sent)) return true;
  if ("booking" in of && (await endedByTutor(d, rows[0]))) return true;
  const visits = await visitsOf(
    d,
    rows.map((r) => r.id),
    true
  );
  return roomClosed(
    rows.flatMap((r) => visits.get(r.id) ?? []),
    rows[0].scheduled_start
  );
}

/** The sessions as a page is given them: one past its end that may still be held says whether it is over for good
 *  (`closed`), so that Join is right from the first drawing. One that could not be told is not. An outside tutor's own
 *  has no record of its room. */
export async function withClosed<
  T extends { id: string; kind: string; cohortId: string | null; start: string; end: string },
>(d: SupabaseClient, sessions: readonly T[], now: number): Promise<(T & { closed?: boolean })[]> {
  return Promise.all(
    sessions.map(async (s) =>
      s.kind === "own" || !runsOver(Date.parse(s.end), now)
        ? s
        : {
            ...s,
            closed: await closedForGood(
              d,
              s.cohortId ? { cohort: s.cohortId, start: s.start } : { booking: s.id }
            ).catch(() => false),
          }
    )
  );
}
