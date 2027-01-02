/*
 * Schedule for a real Private student, in the shape the Schedule screen draws
 * (src/app/dashboard/student/_portal/scheduleData.ts): their sessions from `bookings`, the hours of
 * their packages plus any hours bought on the tab, the late pass and this month's moves from
 * `booking_changes`, their tutor, and the tutor's booking calendar so times can be booked through
 * the existing endpoints (/api/availability and /api/bookings/*, which go through Cal.com). It reads
 * the same record the booking endpoints check (src/lib/bookings/state.ts), so the page and the
 * server agree on hours, moves and the late pass.
 */
import "server-only";
import type { SupabaseClient } from "@supabase/supabase-js";
import type { CalendarData } from "@/components/student-portal/calendar/load";
import type { StudentContext } from "@/lib/student/context";
import type { Account, Session } from "@/app/dashboard/student/_portal/scheduleData";
import { withClosed } from "@/lib/attendance/closed";
import { recordingViews } from "@/lib/recordings/read";
import type { RecordingView } from "@/lib/recordings/rules";
import { isPack } from "@/lib/bookings/rules";
import { loadStudentBookings, sessionFrom, type BookingRecord } from "@/lib/bookings/state";
import type { StudentOwnSession } from "@/lib/tutor-portal/own-sessions";
import { personalZoomLinks } from "@/lib/tutor-portal/zoom-links";

export interface RealSchedule {
  account: Account;
  /** The student's tutor, and the Cal event type they are booked through (null until set up). */
  tutor: { name: string; clerkId: string; eventTypeId: number | null } | null;
  /** The SAT, as a time, when the student entered one. */
  satDay: number | null;
  /** Sessions an outside tutor set with them: on no package, and changed only by that tutor. */
  outside?: Session[];
}

/** An outside tutor's sessions with a Private student, as Schedule shows them. */
export const outsideOf = (own: readonly StudentOwnSession[]): Session[] =>
  own.map((s) => ({
    id: s.id,
    start: Date.parse(s.start),
    minutes: (Date.parse(s.end) - Date.parse(s.start)) / 60_000,
    focus: [],
    state: "booked",
    joinUrl: s.join ?? undefined,
    outside: s.tutor ?? "your tutor",
  }));

/** `tutorLink`: the personal Zoom link of the tutor who holds it, for a session with no meeting of its own. */
export function sessionOf(
  b: BookingRecord,
  nowMs: number,
  tutorLink?: string | null,
  recording?: RecordingView
): Session {
  const s = sessionFrom(b, nowMs);
  return {
    id: s.id,
    start: s.start,
    minutes: s.minutes,
    focus: b.work_on ?? [],
    note: b.note ?? undefined,
    state: s.state,
    joinUrl: b.zoom_join_url ?? tutorLink ?? undefined,
    moved: s.moved,
    recording,
  };
}

/** Throws when a part of it could not be read. Null for a plan with no package. */
export async function loadSchedule(
  db: SupabaseClient,
  ctx: StudentContext,
  calendar: CalendarData | null,
  nowMs: number
): Promise<RealSchedule | null> {
  // told as "didn't load": without these reads it would say nothing is booked, every hour is free, or no tutor yet
  if (!calendar || calendar.unread.tutor) throw new Error("the student's tutor could not be read");
  const pack = isPack(ctx.plan.id) ? ctx.plan.id : null;
  if (!pack) return null;
  const mine = await loadStudentBookings(
    db,
    { studentUuid: ctx.userId, clerkId: ctx.clerkId, pack },
    nowMs,
    { strict: true }
  );
  const t = calendar.tutor;
  // each session's own tutor: after a change of tutor, a session still booked with the earlier one is in their room
  const [links, recordings, ends] = await Promise.all([
    personalZoomLinks(
      db,
      mine.bookings.map((b) => b.tutor_id)
    ),
    recordingViews(db, mine.bookings, nowMs),
    withClosed(
      db,
      mine.bookings.map((b) => ({
        ...{ id: b.id, kind: "private", cohortId: null },
        ...{ start: b.scheduled_start, end: b.scheduled_end },
      })),
      nowMs
    ),
  ]);
  const closed = new Set(ends.flatMap((s) => (s.closed ? [s.id] : [])));
  const account: Account = {
    pack,
    bought: mine.bought,
    bonusMinutes: 0,
    latePass: mine.latePass,
    moves: mine.moves,
    sessions: mine.bookings.map((b) => ({
      ...sessionOf(b, nowMs, links.get(b.tutor_id), recordings.get(b.id)),
      ...(closed.has(b.id) ? { closed: true } : {}),
    })),
  };
  return {
    account,
    tutor: t ? { name: t.name, clerkId: t.clerkId, eventTypeId: t.eventTypeId } : null,
    // noon UTC on the SAT's own day: that calendar day in every US zone, whatever the server's zone
    satDay: ctx.testDate ? Date.parse(`${ctx.testDate.slice(0, 10)}T12:00:00Z`) : null,
  };
}
