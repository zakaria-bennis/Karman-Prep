// Pay for a Private session the student didn't come to: the tutor's rate for its whole length (founder,
// 2026-12-30). A missed session has no status, so its pay record is made when Zoom's record
// shows it was missed (attendance/decide.ts), and says so itself (sessions.status "no_show"), which is what lets Pay out send it. From there it is paid like any other: his approval, a
// hold, and so on. A class is paid in ./classes.ts, never here. Server only.
import "server-only";
import type { SupabaseClient } from "@supabase/supabase-js";
import { computePayout } from "@/lib/payouts/compute-amount";
import { createAdminClient } from "@/lib/supabase/server";
import { isClassBooking } from "./class-rules";

const db = () => createAdminClient() as unknown as SupabaseClient;

type Booking = {
  id: string;
  tutor_id: string;
  session_id: string | null;
  scheduled_start: string;
  scheduled_end: string;
  duration_minutes: number | null;
  plan_tier: string;
};

/** Makes the pay of every missed Private session among these bookings. One that has its pay already is left
 *  as it is, so asking again is safe. Throws when it could not be made. */
export async function payMissed(bookingIds: readonly string[]): Promise<void> {
  if (!bookingIds.length) return;
  const d = db();
  const { data, error } = await d
    .from("bookings")
    .select("id, tutor_id, session_id, scheduled_start, scheduled_end, duration_minutes, plan_tier")
    .in("id", bookingIds)
    .is("cohort_id", null)
    .eq("status", "no_show");
  if (error) throw error;
  for (const b of (data ?? []) as Booking[]) if (!isClassBooking(b)) await payOne(d, b);
}

async function payOne(d: SupabaseClient, b: Booking): Promise<void> {
  const { data: tutor, error: noRate } = await d
    .from("users")
    .select("hourly_rate")
    .eq("id", b.tutor_id)
    .maybeSingle();
  if (noRate) throw noRate;
  const minutes =
    b.duration_minutes ?? (Date.parse(b.scheduled_end) - Date.parse(b.scheduled_start)) / 60_000;
  const pay = computePayout(minutes, (tutor as { hourly_rate: number | null } | null)?.hourly_rate);
  const sessionId = b.session_id ?? (await attached(d, b));
  if (!sessionId) return;
  // two students in one session: it was missed only if neither came
  const { data: came, error: unread } = await d
    .from("bookings")
    .select("id")
    .eq("session_id", sessionId)
    .in("status", ["scheduled", "completed"])
    .limit(1);
  if (unread) throw unread;
  if (came?.length) return;
  const { error } = await d
    .from("sessions")
    .update({
      status: "no_show",
      tutor_hours: pay.paidHours,
      payout_amount: pay.payoutAmount,
      payout_status: "pending",
    })
    .eq("id", sessionId)
    .is("cohort_id", null)
    .eq("payout_status", "not_eligible");
  if (error) throw error;
}

/** A session for a booking that has none, with no pay in it yet: one left behind when this is cut short is
 *  never paid. Null when the booking got one meanwhile, or is not missed any more. */
async function attached(d: SupabaseClient, b: Booking): Promise<string | null> {
  const id = crypto.randomUUID();
  const { error } = await d.from("sessions").insert({
    id,
    tutor_id: b.tutor_id,
    scheduled_start: b.scheduled_start,
    scheduled_end: b.scheduled_end,
    status: "no_show",
    payout_status: "not_eligible",
  });
  if (error) throw error;
  // attached only while the booking has none and is still missed: never two pay records for one session
  const { data: mine, error: loose } = await d
    .from("bookings")
    .update({ session_id: id })
    .eq("id", b.id)
    .eq("status", "no_show")
    .is("session_id", null)
    .select("id");
  if (loose || !mine?.length) await d.from("sessions").delete().eq("id", id);
  if (loose) throw loose;
  return mine?.length ? id : null;
}
