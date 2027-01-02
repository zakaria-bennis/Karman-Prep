import "server-only";
/* What became of sessions, and the times Zoom recorded, for the screens and the hours that count them. */
import type { SupabaseClient } from "@supabase/supabase-js";
import { withEnds } from "./ended";
import { shownStatus, timesOf, type Outcome, type Times, type Visit } from "./rules";

const AT_ONCE = 100;
/** The table is not made yet on this database: nothing is decided, and sessions read as before. */
const missingTable = (e: { code?: string }) => e.code === "42P01" || e.code === "PGRST205";

async function read<T>(
  db: SupabaseClient,
  table: string,
  columns: string,
  ids: readonly string[],
  strict: boolean
): Promise<T[]> {
  const parts = Array.from({ length: Math.ceil(ids.length / AT_ONCE) }, (_, i) =>
    ids.slice(i * AT_ONCE, (i + 1) * AT_ONCE)
  );
  const got = await Promise.all(
    parts.map((some) => db.from(table).select(columns).in("booking_id", some))
  );
  return got.flatMap(({ data, error }) => {
    if (error) {
      console.error(`[attendance] ${table} could not be read:`, error.message);
      if (strict && !missingTable(error)) throw new Error("attendance could not be read");
    }
    return (data ?? []) as unknown as T[];
  });
}

/** `strict`: a failed read throws, for a decision that spends an hour. */
export async function outcomesOf(
  db: SupabaseClient,
  bookingIds: readonly string[],
  strict = false
): Promise<Map<string, Outcome>> {
  const rows = await read<{ booking_id: string; outcome: Outcome }>(
    db,
    "session_attendance",
    "booking_id, outcome",
    bookingIds,
    strict
  );
  return new Map(rows.map((r) => [r.booking_id, r.outcome]));
}

export async function visitsOf(
  db: SupabaseClient,
  bookingIds: readonly string[],
  strict = false
): Promise<Map<string, Visit[]>> {
  const rows = await read<Visit & { booking_id: string }>(
    db,
    "session_visits",
    "booking_id, who, what, at",
    bookingIds,
    strict
  );
  const out = new Map<string, Visit[]>();
  for (const r of rows) out.set(r.booking_id, [...(out.get(r.booking_id) ?? []), r]);
  return out;
}

/** The times to show for sessions that are over. One with nothing recorded is left out. */
export async function timesFor(
  db: SupabaseClient,
  sessions: readonly { id: string; start: string; end: string }[],
  now: number
): Promise<Map<string, Times>> {
  const over = sessions.filter((s) => Date.parse(s.end) <= now);
  const visits = await visitsOf(
    db,
    over.map((s) => s.id)
  );
  return new Map(
    over.flatMap((s) => {
      const t = timesOf(visits.get(s.id) ?? [], s);
      return t.student || t.tutor ? [[s.id, t] as const] : [];
    })
  );
}

/** Bookings as every screen reads them: the status says what became of the session, and `came` who was there
 *  and when. One its tutor has ended is over from then (ended.ts). */
export async function withAttendance<
  T extends { id: string; status: string; scheduled_start: string; scheduled_end: string },
>(db: SupabaseClient, booked: readonly T[], now: number): Promise<(T & { came?: Times })[]> {
  const bookings = await withEnds(db, booked, now);
  const over = bookings.filter((b) => Date.parse(b.scheduled_end) <= now);
  if (!over.length) return bookings;
  const [outcomes, times] = await Promise.all([
    outcomesOf(
      db,
      over.map((b) => b.id)
    ),
    timesFor(
      db,
      over.map((b) => ({ id: b.id, start: b.scheduled_start, end: b.scheduled_end })),
      now
    ),
  ]);
  return bookings.map((b) => ({
    ...b,
    status: shownStatus(b.status, outcomes.get(b.id)),
    came: times.get(b.id),
  }));
}
