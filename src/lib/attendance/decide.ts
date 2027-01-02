import "server-only";
/*
 * Decides what became of each session once it is over, and does what follows from it. Every session is
 * decided once, by the hourly job, never while it runs. Who is charged, paid and told:
 *   held          the hour is used. The tutor's status makes their pay.
 *   missed        the hour is used, the tutor is paid in full, and the family is told (mail/runs, parent alerts).
 *   tutor_absent  the family keeps the hour, the tutor is not paid, and the founder is told on Today.
 *   unclear       nobody is charged or paid, and it waits on the founder's Today.
 * A class on a student's own calendar is only marked held or missed: it uses no hours. Classes and workshops
 * themselves are in ./rooms.ts.
 */
import type { SupabaseClient } from "@supabase/supabase-js";
import { createAdminClient } from "@/lib/supabase/server";
import { consumeTokenForBooking, releaseTokenFromBooking } from "@/lib/supabase/queries/tokens";
import { holdPay, payLeft, releaseHold } from "@/lib/tutor-pay/hold";
import { payMissed } from "@/lib/tutor-pay/missed";
import { allPages } from "@/lib/tutor-portal/paged";
import { visitsOf } from "./read";
import { settleRoom, waitingRooms } from "./rooms";
import { judge, LAST_WORD_MS, timesOf, WHY, type Outcome, type Times, type Why } from "./rules";

const db = () => createAdminClient() as unknown as SupabaseClient;
const MIN = 60_000;
/** Zoom's last messages may come a little after the end. */
const SETTLE_MS = 15 * MIN;
const BACK_MS = 7 * 24 * 60 * MIN;

type Booking = {
  id: string;
  cohort_id: string | null;
  session_id: string | null;
  status: "scheduled" | "completed" | "no_show";
  scheduled_start: string;
  scheduled_end: string;
  recap_email_sent: boolean | null;
};
const COLUMNS =
  "id, cohort_id, session_id, status, scheduled_start, scheduled_end, recap_email_sent";

/** The hourly look. Never throws. Answers how many were decided. */
export async function decideSessions(now = Date.now()): Promise<number> {
  let done = 0;
  try {
    const d = db();
    const all = await allPages<Booking>(
      (from, to) =>
        d
          .from("bookings")
          .select(COLUMNS)
          .in("status", ["scheduled", "completed", "no_show"])
          .gte("scheduled_end", new Date(now - BACK_MS).toISOString())
          .lte("scheduled_end", new Date(now - SETTLE_MS).toISOString())
          .order("scheduled_end", { ascending: false })
          .order("id")
          .range(from, to),
      { strict: true }
    );
    const decided = await decidedOf(
      d,
      all.map((b) => b.id)
    );
    const left = all.filter((b) => !decided.has(b.id));
    const visits = await visitsOf(
      d,
      left.map((b) => b.id),
      true
    );
    for (const b of left)
      try {
        if (await decideOne(d, b, visits.get(b.id) ?? [], now)) done += 1;
      } catch (e) {
        // the next hour tries it again: everything it does can be done twice
        console.error("[attendance] a session was not decided:", (e as Error).message);
      }
  } catch (e) {
    console.error("[attendance] the hourly look failed:", (e as Error).message);
  }
  return done;
}

/** Unlike the screens, a table that is not there stops the job. */
async function decidedOf(d: SupabaseClient, ids: readonly string[]): Promise<Set<string>> {
  const out = new Set<string>();
  for (let i = 0; i < ids.length; i += 100) {
    const { data, error } = await d
      .from("session_attendance")
      .select("booking_id")
      .in("booking_id", ids.slice(i, i + 100));
    if (error) throw new Error(error.message);
    for (const r of (data ?? []) as { booking_id: string }[]) out.add(r.booking_id);
  }
  return out;
}

async function decideOne(
  d: SupabaseClient,
  b: Booking,
  visits: Parameters<typeof judge>[0],
  now: number
): Promise<boolean> {
  const slot = { start: b.scheduled_start, end: b.scheduled_end };
  let { outcome, why }: { outcome: Outcome; why: Why | null } =
    // marked before, and the row was not kept: the same again
    b.status === "completed"
      ? { outcome: "held", why: null }
      : b.status === "no_show"
        ? { outcome: "missed", why: null }
        : judge(visits, slot, !!b.recap_email_sent);
  // nobody is found missing until Zoom's last word can have come
  if (
    b.status === "scheduled" &&
    outcome !== "held" &&
    now < Date.parse(b.scheduled_end) + LAST_WORD_MS
  )
    return false;
  if (!(await carryOut(d, b, outcome)))
    ({ outcome, why } = { outcome: "unclear", why: "status_sent" });
  if (outcome === "unclear") await carryOut(d, b, outcome);
  const waits = outcome === "tutor_absent" || (outcome === "unclear" && !b.cohort_id);
  const at = new Date().toISOString();
  const { error } = await d
    .from("session_attendance")
    .upsert(
      { booking_id: b.id, outcome, why, decided_at: at, settled_at: waits ? null : at },
      { onConflict: "booking_id", ignoreDuplicates: true }
    );
  if (error) throw new Error(error.message);
  return true;
}

const must = (r: { error: { message: string } | null }) => {
  if (r.error) throw new Error(r.error.message);
};

/** What follows from an outcome; safe to do twice. False when a missed session's status went out meanwhile. */
async function carryOut(
  d: SupabaseClient,
  b: Booking,
  outcome: Outcome,
  byFounder = false
): Promise<boolean> {
  switch (outcome) {
    case "held":
      must(
        await d
          .from("bookings")
          .update({ status: "completed" })
          .eq("id", b.id)
          .eq("status", "scheduled")
      );
      await consumeTokenForBooking({ bookingId: b.id, reason: "completed" });
      await releaseHold(d, b.session_id);
      return true;
    case "missed": {
      if (b.status !== "no_show") {
        const mark = d
          .from("bookings")
          .update({ status: "no_show" })
          .eq("id", b.id)
          .eq("status", "scheduled");
        const got = await (
          byFounder ? mark : mark.or("recap_email_sent.is.null,recap_email_sent.eq.false")
        ).select("id");
        must(got);
        if (!got.data?.length) return false;
      }
      await consumeTokenForBooking({ bookingId: b.id, reason: "no_show" });
      await payMissed([b.id]);
      await releaseHold(d, b.session_id);
      return true;
    }
    case "tutor_absent":
    case "not_held":
      await releaseTokenFromBooking(b.id);
      await holdPay(d, b.session_id, "attendance");
      return true;
    case "unclear":
      // a status sent for a session Zoom doesn't show as held: its pay waits for the founder
      await holdPay(d, b.session_id, "attendance");
      return true;
  }
}

export type Decision = "held" | "missed" | "not_held";

/** An admin decides one that waits on them: a Private session, or what ./rooms.ts asks. False when it no longer does, and where its pay is when a session that
 *  was not held had it out already. Throws when it did not go through, and then it still waits. */
export async function settleSession(
  bookingId: string,
  as: Decision
): Promise<boolean | "leaving" | "gone"> {
  const d = db();
  const room = await settleRoom(bookingId, as);
  if (room !== null) return room;
  const { data: row, error } = await d
    .from("session_attendance")
    .select("outcome")
    .eq("booking_id", bookingId)
    .is("settled_at", null)
    .maybeSingle();
  if (error) throw new Error(error.message);
  if (!row) return false;
  const was = (row as { outcome: Outcome }).outcome;
  const { data: found, error: unread } = await d
    .from("bookings")
    .select(COLUMNS)
    .eq("id", bookingId)
    .maybeSingle();
  if (unread) throw new Error(unread.message);
  // canceled since: there is nothing left to decide, and its pay waits in Money
  if (!found || (found as { status: string }).status === "cancelled") return false;
  const b = found as Booking;
  // one press at a time: the second finds it settled
  const outcome = as === "not_held" && was === "tutor_absent" ? was : as;
  const { data: mine, error: unclaimed } = await d
    .from("session_attendance")
    .update({ outcome, settled_at: new Date().toISOString() })
    .eq("booking_id", bookingId)
    .is("settled_at", null)
    .select("booking_id");
  if (unclaimed) throw new Error(unclaimed.message);
  if (!mine?.length) return false;
  try {
    if (!(await carryOut(d, b, outcome, true))) throw new Error("the session changed meanwhile");
    const left = as === "not_held" && !b.cohort_id ? await payLeft(d, b.session_id) : null;
    return left ?? true;
  } catch (e) {
    await d
      .from("session_attendance")
      .update({ outcome: was, settled_at: null })
      .eq("booking_id", bookingId);
    throw e;
  }
}

export interface WaitingSession {
  /** What settleSession takes: a booking's id, or a row's of room_outcomes. */
  bookingId: string;
  /** "seat": one student in a class that was held. `student` is then them, and for a class or a workshop its name. */
  what: "private" | "class" | "workshop" | "seat";
  /** Who led it, when it was someone else than `tutor`. */
  led: string | null;
  /** The class a "seat" is in. */
  of?: string | null;
  outcome: "tutor_absent" | "unclear";
  why: string | null;
  tutor: string;
  student: string;
  isClass: boolean;
  start: string;
  decidedAt: string;
  times: Times;
  statusSent: boolean;
}

/** Everything waiting on an admin, the longest first. Throws when the list cannot be read. */
export async function waitingSessions(): Promise<WaitingSession[]> {
  const [sessions, rooms] = await Promise.all([waitingBookings(), waitingRooms()]);
  return [
    ...sessions,
    ...rooms.map(
      (r): WaitingSession => ({
        bookingId: r.id,
        what: r.what,
        led: r.led,
        outcome: r.outcome,
        why: r.why,
        tutor: r.tutor,
        student: r.name,
        of: r.of,
        // the card for a class only says "Done": these need an answer
        isClass: false,
        start: r.start,
        decidedAt: r.decidedAt,
        times: r.times,
        statusSent: false,
      })
    ),
  ].sort((a, b) => Date.parse(a.decidedAt) - Date.parse(b.decidedAt));
}

async function waitingBookings(): Promise<WaitingSession[]> {
  const d = db();
  const read = async <T>(q: PromiseLike<{ data: unknown; error: { message: string } | null }>) => {
    const { data, error } = await q;
    if (error) throw new Error(error.message);
    return (data ?? []) as T[];
  };
  const waiting = await read<{
    booking_id: string;
    outcome: "tutor_absent" | "unclear";
    why: Why | null;
    decided_at: string;
  }>(
    d
      .from("session_attendance")
      .select("booking_id, outcome, why, decided_at")
      .is("settled_at", null)
      .order("decided_at")
      .limit(100)
  );
  if (!waiting.length) return [];
  const ids = waiting.map((w) => w.booking_id);
  const [bookings, visits] = await Promise.all([
    read<Booking & { tutor_id: string; student_id: string }>(
      d
        .from("bookings")
        .select(`${COLUMNS}, tutor_id, student_id`)
        .in("id", ids)
        .neq("status", "cancelled")
    ),
    visitsOf(d, ids),
  ]);
  type Name = { id: string; first_name: string | null; last_name: string | null };
  const people = new Map(
    (
      await read<Name>(
        d
          .from("users")
          .select("id, first_name, last_name")
          .in("id", [...new Set(bookings.flatMap((b) => [b.tutor_id, b.student_id]))])
      )
    ).map((p) => [p.id, [p.first_name, p.last_name].filter(Boolean).join(" ").trim()])
  );
  const by = new Map(bookings.map((b) => [b.id, b]));
  return waiting.flatMap((w) => {
    const b = by.get(w.booking_id);
    if (!b) return [];
    return [
      {
        bookingId: b.id,
        what: b.cohort_id ? ("class" as const) : ("private" as const),
        led: null,
        outcome: w.outcome,
        why: w.why ? WHY[w.why] : null,
        tutor: people.get(b.tutor_id) || "The tutor",
        student: people.get(b.student_id) || "A student",
        isClass: !!b.cohort_id,
        start: b.scheduled_start,
        decidedAt: w.decided_at,
        times: timesOf(visits.get(b.id) ?? [], { start: b.scheduled_start, end: b.scheduled_end }),
        statusSent: !!b.recap_email_sent,
      },
    ];
  });
}
