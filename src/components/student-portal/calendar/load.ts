/*
 * Reads a student's live sessions: booked 1:1s (`bookings`), cohort classes (`sessions` of the student's
 * cohorts), and the workshops coming up (`live_events` and the student's `live_event_rsvps`).
 * A source that fails to load shows as empty, and `unread` says so where a student would be misled by it.
 */
import "server-only";
import type { SupabaseClient } from "@supabase/supabase-js";
import { withEnds } from "@/lib/attendance/ended";
import { createAdminClient } from "@/lib/supabase/server";
import {
  WORKSHOPS_SHOWN,
  insideChangeWindow,
  safeTimeZone,
  workshopJoin,
  type BookedSession,
  type Workshop,
} from "@/lib/student/calendar";
import { CLASS_BOOKING, hasClassSeat } from "@/lib/plans/class-seat";
import { accountRow } from "@/lib/student/account";
import type { StudentContext } from "@/lib/student/context";
import { taughtRows } from "@/lib/student/homework";
import { canUse, showsCalendar } from "@/lib/student/plan-gate";
import { firstNameOr, fullNameOr } from "@/lib/tutor-portal/person-name";
import { personalZoomLinks } from "@/lib/tutor-portal/zoom-links";
import { teacherOf } from "@/lib/workshops/teacher";

export interface BookingTutor {
  clerkId: string;
  name: string;
  /** The Cal event type the tutor bound on their portal's account page, or null. */
  eventTypeId: number | null;
}

export interface CalendarData {
  timeZone: string;
  /** False when the account has no time zone yet, and `timeZone` is only the usual one: the screen then
   *  goes by the student's own device. */
  zoneKnown: boolean;
  booked: BookedSession[];
  /** The next ones, soonest first, at most five. */
  workshops: Workshop[];
  /** The tutor a 1:1 student books with, when the plan has 1:1s. */
  tutor: BookingTutor | null;
  /** What could not be read: whether they have a tutor, and their sessions and classes. The rest still shows. */
  unread: { tutor: boolean; booked: boolean };
}

type Db = ReturnType<typeof createAdminClient>;
type NameRow = {
  id: string;
  clerk_id: string;
  first_name: string | null;
  last_name: string | null;
  cal_event_type_id: number | string | null;
};

const firstName = (u: NameRow | undefined) => firstNameOr(u, "") || null;
const moveWith = (u: NameRow | undefined): BookedSession["moveWith"] =>
  u
    ? {
        clerkId: u.clerk_id,
        name: firstName(u) ?? "your tutor",
        eventTypeId: u.cal_event_type_id === null ? null : Number(u.cal_event_type_id),
      }
    : null;

async function namesById(db: Db, ids: (string | null)[]): Promise<Map<string, NameRow>> {
  const unique = [...new Set(ids.filter((id): id is string => !!id))];
  if (!unique.length) return new Map();
  const { data } = await db
    .from("users")
    .select("id, clerk_id, first_name, last_name, cal_event_type_id")
    .in("id", unique);
  return new Map(((data ?? []) as NameRow[]).map((u) => [u.id, u]));
}

/** The student's tutor, or null while they have none. A read that fails throws: it is not a student without one. */
async function loadTutor(db: Db, userId: string): Promise<BookingTutor | null> {
  const { data, error } = await db
    .from("tutor_assignments")
    .select("tutor_user_id")
    .eq("student_user_id", userId)
    .is("ended_at", null)
    .limit(1)
    .maybeSingle();
  if (error) throw error;
  const tutorId = (data as { tutor_user_id?: string } | null)?.tutor_user_id;
  if (!tutorId) return null;
  const { data: t, error: unread } = await db
    .from("users")
    .select("id, clerk_id, first_name, last_name, cal_event_type_id")
    .eq("id", tutorId)
    .maybeSingle();
  if (unread) throw unread;
  const row = t as
    | (NameRow & {
        clerk_id: string;
        cal_event_type_id: number | string | null;
      })
    | null;
  if (!row) return null;
  return {
    clerkId: row.clerk_id,
    name: fullNameOr(row, "your tutor"),
    eventTypeId: row.cal_event_type_id === null ? null : Number(row.cal_event_type_id),
  };
}

/** The student's live sessions and the workshops coming up. A student whose plan has no live sessions (Free, or
 *  a school's or tutor's code) is given the sessions of the class they were placed in, and nothing else. */
export async function loadCalendar(
  ctx: Pick<StudentContext, "clerkId" | "userId" | "plan">,
  nowMs = Date.now()
): Promise<CalendarData> {
  const db = createAdminClient();
  // live_events and live_event_rsvps are newer than the generated database types, so they are read
  // through an untyped client.
  const loose = db as unknown as SupabaseClient;
  const nowIso = new Date(nowMs).toISOString();
  // A session stays listed until it has been running for two hours.
  const listedFrom = new Date(nowMs - 2 * 3_600_000).toISOString();

  const live = showsCalendar(ctx.plan);
  // not in anyone's way: it waits for nothing here
  const tutorRead = canUse(ctx.plan, "live:private")
    ? loadTutor(db, ctx.userId).catch((e: unknown) => {
        console.error("[student calendar] the tutor could not be read:", e);
        return "unread" as const;
      })
    : null;

  // the account, the classes and what a teacher set are read once for the page (student/account.ts,
  // student/homework.ts), which has them by now
  const [me, taught] = await Promise.all([
    accountRow(ctx.clerkId).catch(() => null),
    taughtRows(ctx.clerkId),
  ]);
  const kept = (me as { time_zone?: string | null } | null)?.time_zone;
  const timeZone = safeTimeZone(kept);
  const cohortIds = taught.cohorts.map((m) => m.cohort_id as string);

  const [bookings, classes, upcoming] = await Promise.all([
    db
      .from("bookings")
      .select(
        "id, tutor_id, plan_tier, scheduled_start, scheduled_end, zoom_join_url, reschedule_count"
      )
      .eq("student_id", ctx.userId)
      .eq("status", "scheduled")
      .gte("scheduled_start", listedFrom)
      .order("scheduled_start", { ascending: true })
      .limit(20),
    cohortIds.length
      ? db
          .from("sessions")
          .select("id, tutor_id, scheduled_start, scheduled_end, zoom_join_url")
          .in("cohort_id", cohortIds)
          .eq("status", "scheduled")
          .gte("scheduled_start", listedFrom)
          .order("scheduled_start", { ascending: true })
          .limit(20)
      : Promise.resolve({ data: [], error: null }),
    live
      ? loose
          .from("live_events")
          .select("id, title, host_user_id, starts_at, ends_at, join_url")
          .eq("kind", "workshop")
          .is("cancelled_at", null)
          .gte("ends_at", nowIso)
          .order("starts_at", { ascending: true })
          .limit(WORKSHOPS_SHOWN)
      : Promise.resolve({ data: [], error: null }),
  ]);

  type BookingRow = {
    id: string;
    tutor_id: string;
    plan_tier: string;
    scheduled_start: string;
    scheduled_end: string;
    zoom_join_url: string | null;
    reschedule_count: number;
  };
  type ClassRow = {
    id: string;
    tutor_id: string;
    scheduled_start: string;
    scheduled_end: string;
    zoom_join_url: string | null;
  };
  type WorkshopRow = {
    id: string;
    title: string;
    host_user_id: string | null;
    starts_at: string;
    ends_at: string;
    join_url: string | null;
  };
  // a class can be on a student's own bookings too: it is shown while their class is open to them
  let seatUnread: unknown = null;
  const allBookings = ((bookings.data ?? []) as BookingRow[]).filter(
    (b) => live || b.plan_tier === CLASS_BOOKING
  );
  const classOpen =
    !allBookings.some((b) => b.plan_tier === CLASS_BOOKING) ||
    (await hasClassSeat(ctx.clerkId).catch((e: unknown) => {
      seatUnread = e;
      return false;
    }));
  // one its tutor has ended is over from then, as on Schedule
  const bookingRows = await withEnds(
    loose,
    allBookings.filter((b) => classOpen || b.plan_tier !== CLASS_BOOKING),
    nowMs
  );
  const classRows = (classes.data ?? []) as ClassRow[];
  const workshopRows = upcoming.error ? [] : ((upcoming.data ?? []) as WorkshopRow[]);
  if (upcoming.error) console.warn("[student calendar] workshops unavailable");
  const bookedFailed = bookings.error ?? classes.error ?? seatUnread;
  if (bookedFailed) console.error("[student calendar] sessions could not be read:", bookedFailed);

  const spots = () =>
    loose
      .from("live_event_rsvps")
      .select("event_id")
      .eq("user_id", ctx.userId)
      .in(
        "event_id",
        workshopRows.map((w) => w.id)
      );
  // Who teaches, their own Zoom links (for a session with no meeting of its own, as the tutor and the parent see it),
  // and the spots this student saved, asked once more if they fail.
  const [names, links, mine] = await Promise.all([
    namesById(db, [
      ...bookingRows.map((b) => b.tutor_id),
      ...classRows.map((c) => c.tutor_id),
      ...workshopRows.map((w) => w.host_user_id),
    ]),
    personalZoomLinks(
      loose,
      [...bookingRows, ...classRows].map((s) => s.tutor_id)
    ),
    workshopRows.length
      ? spots().then((r) => (r.error ? spots() : r))
      : Promise.resolve({ data: [], error: null }),
  ]);
  const saved = new Set(((mine.data ?? []) as { event_id: string }[]).map((r) => r.event_id));

  const booked: BookedSession[] = [
    ...bookingRows.map((b) => {
      const oneToOne = b.plan_tier === "private" || b.plan_tier === "elite";
      const started = Date.parse(b.scheduled_start) <= nowMs;
      return {
        id: b.id,
        kind: "private" as const,
        title: oneToOne ? "1:1 session" : "Group session",
        start: b.scheduled_start,
        end: b.scheduled_end,
        tutorName: firstName(names.get(b.tutor_id)),
        joinUrl: b.zoom_join_url ?? links.get(b.tutor_id) ?? null,
        canMove: oneToOne && !started && b.reschedule_count < 1,
        moved: b.reschedule_count >= 1,
        canCancel: !started,
        late: insideChangeWindow(b.scheduled_start, nowMs),
        moveWith: moveWith(names.get(b.tutor_id)),
      };
    }),
    ...classRows.map((c) => ({
      id: c.id,
      kind: "cohort" as const,
      title: "Live class",
      start: c.scheduled_start,
      end: c.scheduled_end,
      tutorName: firstName(names.get(c.tutor_id)),
      joinUrl: c.zoom_join_url ?? links.get(c.tutor_id) ?? null,
      canMove: false,
      moved: false,
      canCancel: false,
      late: insideChangeWindow(c.scheduled_start, nowMs),
      moveWith: null,
    })),
  ].sort((a, b) => Date.parse(a.start) - Date.parse(b.start));

  // the link comes with a saved spot; saving one on an open page answers with it (actions.ts)
  const workshops: Workshop[] = workshopRows.map((w) => ({
    id: w.id,
    title: w.title,
    start: w.starts_at,
    end: w.ends_at,
    teacher: teacherOf(names.get(w.host_user_id ?? "")),
    joinUrl: !mine.error && saved.has(w.id) ? workshopJoin(w.id, w.join_url) : null,
    saved: mine.error ? null : saved.has(w.id),
  }));

  const tutor = await tutorRead;
  return {
    timeZone,
    zoneKnown: !!kept && timeZone === kept,
    booked,
    workshops,
    tutor: tutor === "unread" ? null : tutor,
    unread: { tutor: tutor === "unread", booked: !!bookedFailed },
  };
}
