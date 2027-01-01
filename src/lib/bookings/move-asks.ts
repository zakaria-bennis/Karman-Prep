import "server-only";
/*
 * A Karman tutor asks to move a Private session, and only the founder moves it (founder, 2026-12-30). The
 * tutor asks from Schedule (src/app/tutor/_portal/booking-actions.ts) with the time they suggest; it waits
 * on his Today (src/lib/admin/portal/needs.ts), where he moves it or leaves it where it is. An ask is over
 * once the session has another time, is canceled or has begun, and the tutor can take it back before he
 * answers.
 */
import type { SupabaseClient } from "@supabase/supabase-js";
import { alertGrouped } from "@/lib/billing/alerts";
import { CalAdapterError } from "@/lib/integrations/cal";
import { momentAt } from "@/lib/mail/session-at";
import { findBookingById } from "@/lib/supabase/queries/bookings";
import { createAdminClient } from "@/lib/supabase/server";
import { carryOutMove } from "./move";
import { checkMove, FALLBACK_ZONE, zoneOr } from "./rules";
import { dropLock, takeLock } from "./state";

const db = () => createAdminClient() as unknown as SupabaseClient;

type Name = { first_name: string | null; last_name: string | null } | null;
const nameOf = (p: Name, or: string) =>
  [p?.first_name, p?.last_name].filter(Boolean).join(" ").trim() || or;

type Row = {
  id: string;
  booking_id: string;
  from_start: string;
  to_start: string;
  outcome: "moved" | "kept" | null;
  asked_at: string;
};

/** Where a tutor's ask stands, on the session it is about. */
export interface MoveAsk {
  to: string;
  kept: boolean;
}

/** The tutor's asks, by booking: the newest one about the time the session has now. An unread list is an
 *  empty one, so the Schedule still opens. */
export async function asksOf(
  tutorId: string,
  bookings: readonly { id: string; scheduled_start: string }[]
): Promise<Map<string, MoveAsk>> {
  const out = new Map<string, MoveAsk>();
  const { data, error } = await db()
    .from("session_move_asks")
    .select("id, booking_id, from_start, to_start, outcome, asked_at")
    .eq("tutor_id", tutorId)
    .order("asked_at", { ascending: false })
    .limit(200);
  if (error) {
    console.error("[bookings] a tutor's asks to move were not read:", error.message);
    return out;
  }
  const at = new Map(bookings.map((b) => [b.id, Date.parse(b.scheduled_start)]));
  for (const r of (data ?? []) as Row[])
    if (!out.has(r.booking_id) && at.get(r.booking_id) === Date.parse(r.from_start))
      out.set(r.booking_id, { to: r.to_start, kept: r.outcome === "kept" });
  return out;
}

/** Keeps the ask, or changes the time on the one that waits, and emails the founder. False when it was
 *  not kept. */
export async function askToMove(a: {
  bookingId: string;
  tutorId: string;
  tutor: string;
  student: string;
  from: string;
  to: string;
}): Promise<boolean> {
  const d = db();
  const fields = { from_start: a.from, to_start: a.to, asked_at: new Date().toISOString() };
  const change = () =>
    d
      .from("session_move_asks")
      .update({ ...fields, tutor_id: a.tutorId })
      .eq("booking_id", a.bookingId)
      .is("outcome", null)
      .select("id");
  let { data, error } = await change();
  if (!error && !data?.length) {
    const made = await d
      .from("session_move_asks")
      .insert({ booking_id: a.bookingId, tutor_id: a.tutorId, ...fields })
      .select("id");
    // asked twice at once: the other press made the row
    ({ data, error } = made.error?.code === "23505" ? await change() : made);
  }
  if (error || !data?.length) {
    console.error("[bookings] an ask to move was not kept:", error?.message);
    return false;
  }
  const said = (iso: string) => momentAt(new Date(iso), FALLBACK_ZONE);
  // under a name of its own: Today lists the ask itself, and the payment alerts are only payments
  const key = `move-ask:${data[0].id}:${a.to}`;
  const text = {
    subject: `${a.tutor} asks to move ${a.student}'s session`,
    lines: [
      `Now: ${said(a.from)}`,
      `They suggest: ${said(a.to)}`,
      "",
      "Move it, or leave it where it is, under Needs you on Today in your admin.",
    ],
  };
  await alertGrouped(key, key, "move-ask", text, "move-ask");
  return true;
}

/** The ask leaves his list: the tutor no longer wants it. `to` is the time the page shows for it. Null when it could
 *  not be taken back. */
export async function takeBackAsk(
  bookingId: string,
  tutorId: string,
  to: string
): Promise<"back" | "already" | "answered" | null> {
  const { data, error } = await db()
    .from("session_move_asks")
    .delete()
    .eq("booking_id", bookingId)
    .eq("tutor_id", tutorId)
    .is("outcome", null)
    .select("id");
  if (error) {
    console.error("[bookings] an ask to move was not taken back:", error.message);
    return null;
  }
  if (data?.length) return "back";
  // one he answered is kept, and one taken back in another window is gone
  const answered = await db()
    .from("session_move_asks")
    .select("id")
    .eq("booking_id", bookingId)
    .eq("tutor_id", tutorId)
    .eq("to_start", new Date(to).toISOString())
    .limit(1);
  if (answered.error) {
    console.error("[bookings] an ask to move was not read:", answered.error.message);
    return null;
  }
  return answered.data.length ? "answered" : "already";
}

export interface WaitingAsk {
  id: string;
  tutor: string;
  student: string;
  from: string;
  to: string;
  askedAt: string;
}

/** Every ask still waiting on the founder. Throws when the list cannot be read. */
export async function waitingAsks(now: number): Promise<WaitingAsk[]> {
  const { data, error } = await db()
    .from("session_move_asks")
    .select(
      "id, from_start, to_start, asked_at, tutor:users!session_move_asks_tutor_id_fkey(first_name, last_name), booking:bookings!inner(status, scheduled_start, student:users!bookings_student_id_fkey(first_name, last_name))"
    )
    .is("outcome", null)
    .gt("from_start", new Date(now).toISOString())
    .order("asked_at")
    .limit(200);
  if (error) throw new Error(error.message);
  type Full = Row & {
    tutor: Name;
    booking: { status: string; scheduled_start: string; student: Name };
  };
  return ((data ?? []) as unknown as Full[])
    .filter(
      (r) =>
        r.booking.status === "scheduled" &&
        Date.parse(r.booking.scheduled_start) === Date.parse(r.from_start)
    )
    .map((r) => ({
      id: r.id,
      tutor: nameOf(r.tutor, "A tutor"),
      student: nameOf(r.booking.student, "a student"),
      from: r.from_start,
      to: r.to_start,
      askedAt: r.asked_at,
    }));
}

type Settled = { ok: true } | { ok: false; error: string };
const GONE = "This one has already been settled, or the session has changed. Open Today again.";
const FAILED = "That did not go through. Try again in a minute.";

const settle = async (askId: string, outcome: "moved" | "kept") =>
  db()
    .from("session_move_asks")
    .update({ outcome, settled_at: new Date().toISOString() })
    .eq("id", askId)
    .is("outcome", null)
    .select("id");

/** The session stays where it is, and the tutor sees that it does. */
export async function keepWhereItIs(askId: string): Promise<Settled> {
  const { data, error } = await settle(askId, "kept");
  if (error) return { ok: false, error: FAILED };
  return data?.length ? { ok: true } : { ok: false, error: GONE };
}

/** Moves the session to the time the tutor suggested: `to` is the one he was shown. The caller has checked
 *  that he is the admin. */
export async function moveAsAsked(askId: string, to: string, by: string): Promise<Settled> {
  const d = db();
  const { data, error } = await d
    .from("session_move_asks")
    .select("id, booking_id, from_start, to_start, outcome, asked_at")
    .eq("id", askId)
    .maybeSingle();
  if (error) return { ok: false, error: FAILED };
  const ask = data as Row | null;
  // the tutor may have suggested another time since he opened the page
  if (!ask || ask.outcome || Date.parse(ask.to_start) !== Date.parse(to))
    return { ok: false, error: GONE };
  const now = Date.now();
  if (Date.parse(ask.to_start) <= now)
    return { ok: false, error: "The time they suggested has passed." };
  const first = await findBookingById(ask.booking_id);
  if (!first) return { ok: false, error: GONE };
  const lock = await takeLock(d, first.student_id);
  if (lock === "error") return { ok: false, error: FAILED };
  if (lock === "busy")
    return { ok: false, error: "Another change is going through. Please wait a few seconds." };
  try {
    // read again under the lock: the family may have moved or canceled it a moment ago
    const booking = await findBookingById(ask.booking_id);
    if (
      !booking ||
      booking.status !== "scheduled" ||
      Date.parse(booking.scheduled_start) !== Date.parse(ask.from_start) ||
      Date.parse(booking.scheduled_start) <= now
    )
      return { ok: false, error: GONE };
    if (!booking.cal_booking_uid)
      return {
        ok: false,
        error: "This session isn't on the booking calendar, so it can't move here.",
      };
    const { data: student } = await d
      .from("users")
      .select("time_zone")
      .eq("id", booking.student_id)
      .maybeSingle();
    const zone = zoneOr((student as { time_zone: string | null } | null)?.time_zone);
    const verdict = checkMove({
      pack: null,
      session: { start: Date.parse(booking.scheduled_start), moved: false },
      to: Date.parse(ask.to_start),
      now,
      zone,
      byTutor: true,
      latePass: false,
      moves: [],
      others: [],
    });
    if (!verdict.ok) return { ok: false, error: verdict.message };
    const done = await carryOutMove(d, {
      booking: { ...booking, cal_booking_uid: booking.cal_booking_uid },
      newStart: new Date(ask.to_start).toISOString(),
      by,
      byKarman: true,
      late: verdict.late,
      usesPass: false,
      zone,
    });
    if (!done.ok) {
      const status = done.calendar instanceof CalAdapterError ? done.calendar.statusCode : 0;
      return {
        ok: false,
        error:
          status >= 400 && status < 500
            ? "The tutor's calendar isn't open at that time, so nothing moved."
            : "The booking calendar didn't answer, so nothing moved. Try again in a minute.",
      };
    }
    // the session has its new time now, which ends the ask whatever this answers
    const { error: open } = await settle(askId, "moved");
    if (open) console.error("[bookings] an ask was not marked moved:", open.message);
    return { ok: true };
  } catch (e) {
    console.error("[bookings] a session was not moved:", (e as Error)?.message ?? e);
    return { ok: false, error: FAILED };
  } finally {
    await dropLock(d, first.student_id, lock);
  }
}
