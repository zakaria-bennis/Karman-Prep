import "server-only";
/* When a tutor ended a session in Karman: it is over on every page from then, though its planned time is not. Only for
   what the pages show and Join. What became of it, its hours and its pay never read this (rules.ts). */
import type { SupabaseClient } from "@supabase/supabase-js";
import { begun } from "./rules";

const AT_ONCE = 100;
/** The table is not made yet on this database: every session stands until its planned end. */
const missingTable = (e: { code?: string }) => e.code === "42P01" || e.code === "PGRST205";

/** When each was ended. One that nobody ended, or that could not be read, is left out. */
export async function endsOf(
  db: SupabaseClient,
  bookingIds: readonly string[]
): Promise<Map<string, string>> {
  const out = new Map<string, string>();
  for (let i = 0; i < bookingIds.length; i += AT_ONCE) {
    const { data, error } = await db
      .from("session_ends")
      .select("booking_id, ended_at")
      .in("booking_id", bookingIds.slice(i, i + AT_ONCE));
    if (error && !missingTable(error))
      console.error("[attendance] session_ends could not be read:", error.message);
    for (const r of (data ?? []) as { booking_id: string; ended_at: string }[])
      out.set(r.booking_id, r.ended_at);
  }
  return out;
}

type Times = { scheduled_start: string; scheduled_end: string };

/** An end that is of this time of the session: one from before it was moved is not. */
const ofNow = (b: Times, ended: string | undefined): ended is string =>
  !!ended && begun(b.scheduled_start, Date.parse(ended));

/** The sessions as the pages show them: one under way that its tutor has ended, ends when they did. Once its planned
 *  end has gone it reads by its planned time. */
export async function withEnds<T extends Times & { id: string }>(
  db: SupabaseClient,
  bookings: readonly T[],
  now: number
): Promise<T[]> {
  const on = bookings.filter(
    (b) => begun(b.scheduled_start, now) && Date.parse(b.scheduled_end) > now
  );
  if (!on.length) return [...bookings];
  const ends = await endsOf(
    db,
    on.map((b) => b.id)
  );
  return bookings.map((b) => {
    const ended = ends.get(b.id);
    return ofNow(b, ended) && Date.parse(ended) < Date.parse(b.scheduled_end)
      ? { ...b, scheduled_end: ended }
      : b;
  });
}

/** Whether its tutor has ended it. */
export const endedByTutor = async (
  db: SupabaseClient,
  b: { id: string; scheduled_start: string }
) => ofNow({ ...b, scheduled_end: "" }, (await endsOf(db, [b.id])).get(b.id));

/** A session ended this long before its end was shorter than it was booked. */
const CLEARLY = 5 * 60_000;

/** When its tutor ended it, to the minute, if that was clearly before its end: for the status to the parents. */
export async function endedEarly(
  db: SupabaseClient,
  id: string,
  { start, end }: { start: string; end: string }
): Promise<string | null> {
  const ended = (await endsOf(db, [id])).get(id);
  if (!ofNow({ scheduled_start: start, scheduled_end: end }, ended)) return null;
  const at = Date.parse(ended);
  return at < Date.parse(end) - CLEARLY ? new Date(at - (at % 60_000)).toISOString() : null;
}

/** Kept as ended now, or as it was when it has been ended already: only coming back in undoes an end. False when it
 *  was not kept. */
export async function endSession(
  db: SupabaseClient,
  booking: { id: string; start: string }
): Promise<boolean> {
  const was = (await endsOf(db, [booking.id])).get(booking.id);
  if (ofNow({ scheduled_start: booking.start, scheduled_end: "" }, was)) return true;
  const { error } = await db.from("session_ends").upsert(
    { booking_id: booking.id, ended_at: new Date().toISOString() },
    // one from before it was moved gives way; one not seen just now, or kept meanwhile, stands
    { onConflict: "booking_id", ignoreDuplicates: !was }
  );
  if (error) console.error("[attendance] a session's end was not kept:", error.message);
  return !error || missingTable(error);
}

/** The tutor has come back in: it stands again. */
export async function reopenSession(db: SupabaseClient, bookingId: string): Promise<void> {
  const { error } = await db.from("session_ends").delete().eq("booking_id", bookingId);
  if (error && !missingTable(error))
    console.error("[attendance] a session was not opened again:", error.message);
}
