// What the booking rules (./rules.ts) need to know about one Private student, read from the
// database, and the record each change leaves. The booking endpoints and the Schedule tab
// (src/lib/portal/schedule.ts) read the same thing, so the page and the server count hours, moves
// and the late pass the same way.
//   Packages  the student's current Private plan grants (`plan_grants`): their hours, when the first
//             began (sessions count from then) and when the latest began (the late pass is one a
//             package). Without a grant (a test account) the plan's own package and no start.
//   Hours     every current package's hours plus the hours bought on the Schedule
//             (`private_hour_purchases`, less any refunded), less the sessions used or booked
//             (`bookings`).
//   Changes   the moves and cancels already made (`booking_changes`).
// A source that cannot be read counts as empty, so a missing table never blocks a booking.
import "server-only";
import type { SupabaseClient } from "@supabase/supabase-js";
import {
  countedMoves,
  hoursLedger,
  hoursStillPaid,
  latePassLeft,
  packHours,
  stateOfBooking,
  type Change,
  type Pack,
  type SessionState,
} from "./rules";
import { withEnds } from "@/lib/attendance/ended";
import { outcomesOf } from "@/lib/attendance/read";
import { shownStatus } from "@/lib/attendance/rules";

const DAY = 86_400_000;
/** How far back moves are read for the month's count: any zone's month has begun by then. */
const MOVES_BACK_DAYS = 40;
/** How far back sessions are read when no package start is known. */
const SESSIONS_BACK_DAYS = 400;

export interface BookingRecord {
  id: string;
  /** Who holds it: after a change of tutor, not always the student's tutor of today. */
  tutor_id: string;
  status: string;
  scheduled_start: string;
  scheduled_end: string;
  zoom_join_url: string | null;
  reschedule_count: number | null;
  credit_forfeited: boolean | null;
  created_at: string;
  /** What the family asked to work on, and their line to the tutor. */
  work_on?: string[] | null;
  note?: string | null;
  /** Its tutor ended it before its time (attendance/ended.ts): it is over, and its hour counts as it was booked. */
  ended?: boolean;
}

export interface LedgerSession {
  id: string;
  start: number;
  minutes: number;
  state: SessionState;
  /** Moved once already: the bookings table allows one move a session. */
  moved: boolean;
}

export interface StudentBookings {
  pack: Pack;
  /** When the latest package began; null when unknown. */
  packageStart: number | null;
  /** When the first current package began; null when unknown. */
  firstStart: number | null;
  /** Hours bought in all: every current package, plus hours bought on the Schedule. */
  bought: number;
  bookings: BookingRecord[];
  sessions: LedgerSession[];
  changes: Change[];
  hours: ReturnType<typeof hoursLedger>;
  latePass: boolean;
  /** When the student's recent moves were made (the last forty days). */
  moves: number[];
}

type GrantRow = { plan_id: string; starts_at: string; expires_at: string | null };
type ChangeRow = {
  kind: "move" | "cancel";
  created_at: string;
  by_tutor: boolean;
  used_late_pass: boolean;
  pass_back_at: string | null;
};

/** A table not made yet on this database (Postgres 42P01, PostgREST PGRST205): read as empty, so it
 *  never blocks a booking. Matched by code only: a missing column's message also says "does not
 *  exist", and that is a real fault. */
const missingTable = (e: { code?: string }) => e.code === "42P01" || e.code === "PGRST205";

/** A read's rows. Any other failure: an email's hours read it as empty, but the Schedule page says it didn't
 *  load, and a booking, cancel or move is refused (`strict`), since an empty ledger means every hour free and
 *  the late pass unused (reliability sweep, 2026-12-09). */
const rows = <T>(
  r: { data: unknown; error: { message: string; code?: string } | null },
  what: string,
  strict = false
): T[] => {
  if (r.error) {
    console.error(`[bookings] ${what} could not be read:`, r.error.message);
    if (strict && !missingTable(r.error)) throw new Error(`${what} could not be read`);
  }
  return (r.data ?? []) as T[];
};

export const sessionFrom = (b: BookingRecord, now: number): LedgerSession => {
  const start = Date.parse(b.scheduled_start);
  const minutes = Math.round((Date.parse(b.scheduled_end) - start) / 60_000);
  const state = stateOfBooking(
    { status: b.status, start, minutes, creditForfeited: b.credit_forfeited === true },
    now
  );
  return {
    id: b.id,
    start,
    minutes,
    state: b.ended && state === "booked" ? "done" : state,
    moved: (b.reschedule_count ?? 0) >= 1,
  };
};

/** Everything the rules need about one student. `clerkId` finds their plan grants. */
export async function loadStudentBookings(
  db: SupabaseClient,
  who: { studentUuid: string; clerkId: string; pack: Pack },
  now: number,
  /** For a decision (book, cancel, move) and the Schedule: a failed read throws instead of reading as empty. */
  {
    strict = false,
    grantsOnly = false,
  }: {
    strict?: boolean;
    /** Without a package in force, count none of its hours (`pack` is then only a placeholder). */
    grantsOnly?: boolean;
  } = {}
): Promise<StudentBookings> {
  const nowIso = new Date(now).toISOString();
  const grants = rows<GrantRow>(
    await db
      .from("plan_grants")
      .select("plan_id, starts_at, expires_at")
      .eq("user_id", who.clerkId)
      .in("plan_id", ["private-10", "private-20"])
      .is("revoked_at", null)
      .lte("starts_at", nowIso),
    "plan grants",
    strict
  ).filter((g) => g.expires_at === null || Date.parse(g.expires_at) > now);
  const starts = grants.map((g) => Date.parse(g.starts_at)).filter(Number.isFinite);
  const packageStart = starts.length ? Math.max(...starts) : null;
  const firstStart = starts.length ? Math.min(...starts) : null;
  const sessionsFrom = firstStart ?? now - SESSIONS_BACK_DAYS * DAY;
  const changesFrom = Math.min(packageStart ?? 0, now - MOVES_BACK_DAYS * DAY);

  const [booked, purchases, changeRows] = await Promise.all([
    db
      .from("bookings")
      .select(
        "id, tutor_id, status, scheduled_start, scheduled_end, zoom_join_url, reschedule_count, credit_forfeited, created_at, work_on, note"
      )
      .eq("student_id", who.studentUuid)
      .eq("plan_tier", "private")
      .gte("scheduled_start", new Date(sessionsFrom).toISOString())
      .order("scheduled_start", { ascending: true })
      .limit(300)
      .then((r) => rows<BookingRecord>(r, "bookings", strict)),
    db
      .from("private_hour_purchases")
      .select("hours, amount_cents, refunded_cents")
      .eq("user_id", who.studentUuid)
      .limit(200)
      .then((r) =>
        rows<{ hours: number; amount_cents: number; refunded_cents: number | null }>(
          r,
          "hour purchases",
          strict
        )
      ),
    db
      .from("booking_changes")
      .select("kind, created_at, by_tutor, used_late_pass, pass_back_at")
      .eq("student_id", who.studentUuid)
      .gte("created_at", new Date(changesFrom).toISOString())
      .order("created_at", { ascending: true })
      .limit(500)
      .then((r) => rows<ChangeRow>(r, "booking changes", strict)),
  ]);

  // a session Zoom doesn't show as held uses no hour
  const over = booked.filter((b) => Date.parse(b.scheduled_end) <= now).map((b) => b.id);
  const [outcomes, shown] = await Promise.all([
    outcomesOf(db, over, strict),
    withEnds(db, booked, now),
  ]);
  const bookings = booked.map((b, i) => ({
    ...b,
    ...(shown[i].scheduled_end !== b.scheduled_end && { ended: true }),
    status: shownStatus(b.status, outcomes.get(b.id)),
  }));

  const packagesHours = grants.length
    ? grants.reduce((n, g) => n + packHours(g.plan_id as Pack), 0)
    : grantsOnly
      ? 0
      : packHours(who.pack);
  // a refunded purchase counts only for the hours still paid for (stripe-events.ts, onHoursRefund)
  const bought =
    packagesHours +
    purchases.reduce(
      (n, p) =>
        n +
        hoursStillPaid({
          hours: Number(p.hours) || 0,
          amountCents: Number(p.amount_cents) || 0,
          refundedCents: Number(p.refunded_cents) || 0,
        }),
      0
    );
  const sessions = bookings.map((b) => sessionFrom(b, now));
  const changes: Change[] = changeRows.map((c) => ({
    kind: c.kind,
    at: Date.parse(c.created_at),
    byTutor: c.by_tutor,
    usedLatePass: c.used_late_pass,
    passBack: c.pass_back_at !== null,
  }));
  return {
    pack: who.pack,
    packageStart,
    firstStart,
    bought,
    bookings,
    sessions,
    changes,
    hours: hoursLedger({ bought, bonusMinutes: 0, sessions }),
    latePass: latePassLeft(changes, packageStart),
    moves: countedMoves(changes).filter((t) => t >= now - MOVES_BACK_DAYS * DAY),
  };
}

/** The student's sessions that are not canceled or given back, other than `except` (for the weekly cap). */
export const othersOf = (state: StudentBookings, except?: string) =>
  state.sessions.filter((s) => s.state !== "canceled" && s.state !== "not_held" && s.id !== except);

export interface NewChange {
  bookingId: string;
  studentId: string;
  kind: "move" | "cancel";
  late: boolean;
  usedLatePass: boolean;
  byTutor: boolean;
  fromStart: string | null;
  toStart: string | null;
  byUserId: string | null;
}

/** Records one move or cancel. The change itself has already been made, so a failure to record it
 *  is logged, not thrown. */
export async function recordChange(db: SupabaseClient, c: NewChange): Promise<void> {
  const { error } = await db.from("booking_changes").insert({
    booking_id: c.bookingId,
    student_id: c.studentId,
    kind: c.kind,
    late: c.late,
    used_late_pass: c.usedLatePass,
    by_tutor: c.byTutor,
    from_start: c.fromStart,
    to_start: c.toStart,
    by_user_id: c.byUserId,
  });
  if (error) console.error("[bookings] a change could not be recorded:", error.message);
}

/** How long a student's booking lock is held (users.booking_lock_until). It stops two changes at
 *  once from both passing the rules (a double press, two tabs), and runs out by itself. Longer than a change can
 *  take: each call to Cal.com or Zoom gives up after OUTSIDE_MS (lib/integrations/outside.ts). */
export const LOCK_MS = 60_000;

/** The lock one change holds: only it can let it go. */
export type BookingLock = { until: string };

/** Takes the student's booking lock: the lock, "busy" (another change holds it) or "error". */
export async function takeLock(
  db: SupabaseClient,
  studentUuid: string,
  now = Date.now()
): Promise<BookingLock | "busy" | "error"> {
  const until = new Date(now + LOCK_MS).toISOString();
  const { data, error } = await db
    .from("users")
    .update({ booking_lock_until: until })
    .eq("id", studentUuid)
    .or(`booking_lock_until.is.null,booking_lock_until.lt.${new Date(now).toISOString()}`)
    .select("id")
    .maybeSingle();
  if (error) {
    console.error("[bookings] lock could not be taken:", error.message);
    return "error";
  }
  return data ? { until } : "busy";
}

/** Whether a change made on our site is under way for this student. */
export async function lockHeld(
  db: SupabaseClient,
  studentUuid: string,
  now = Date.now()
): Promise<boolean> {
  const { data, error } = await db
    .from("users")
    .select("booking_lock_until")
    .eq("id", studentUuid)
    .maybeSingle();
  if (error) throw new Error(`a booking lock could not be read: ${error.message}`);
  const until = (data as { booking_lock_until: string | null } | null)?.booking_lock_until;
  return !!until && Date.parse(until) > now;
}

/** Lets go of this lock, and never of one another change has taken since. */
export async function dropLock(
  db: SupabaseClient,
  studentUuid: string,
  lock: BookingLock
): Promise<void> {
  await db
    .from("users")
    .update({ booking_lock_until: null })
    .eq("id", studentUuid)
    .eq("booking_lock_until", lock.until);
}

/** The student's own tutor by Clerk id, with the booking calendar they bound; null when this is not
 *  the student's tutor (a session is always with the student's own tutor). */
export async function ownTutor(
  db: SupabaseClient,
  studentUuid: string,
  tutorClerkId: string
): Promise<{ uuid: string; eventTypeId: string | null } | null> {
  const { data: tutor } = await db
    .from("users")
    .select("id, cal_event_type_id")
    .eq("clerk_id", tutorClerkId)
    .maybeSingle();
  const row = tutor as { id: string; cal_event_type_id: string | number | null } | null;
  if (!row) return null;
  const { data: link } = await db
    .from("tutor_assignments")
    .select("tutor_user_id")
    .eq("student_user_id", studentUuid)
    .eq("tutor_user_id", row.id)
    .is("ended_at", null)
    .limit(1)
    .maybeSingle();
  if (!link) return null;
  return {
    uuid: row.id,
    eventTypeId: row.cal_event_type_id == null ? null : String(row.cal_event_type_id),
  };
}

/** The Cal.com event types of the tutors a student is with now. Free times are shown for these alone:
 *  the number in the request is not passed to Cal.com as sent, so one student cannot read the calendar
 *  of a tutor who is not theirs (found 2026-12-27). */
export async function ownTutorEventTypes(
  db: SupabaseClient,
  studentUuid: string
): Promise<Set<string>> {
  const { data: links } = await db
    .from("tutor_assignments")
    .select("tutor_user_id")
    .eq("student_user_id", studentUuid)
    .is("ended_at", null);
  const tutorIds = ((links ?? []) as Array<{ tutor_user_id: string }>).map((l) => l.tutor_user_id);
  if (tutorIds.length === 0) return new Set();
  const { data: tutors } = await db.from("users").select("cal_event_type_id").in("id", tutorIds);
  return new Set(
    ((tutors ?? []) as Array<{ cal_event_type_id: string | number | null }>)
      .filter((t) => t.cal_event_type_id != null)
      .map((t) => String(t.cal_event_type_id))
  );
}
