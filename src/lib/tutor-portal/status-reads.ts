// Small reads behind a status (./status-server.ts): the parents, where one went, and the session that comes after it.
import type { SupabaseClient } from "@supabase/supabase-js";
import type { Channel } from "./status-server";

export async function parentsOf(d: SupabaseClient, studentUserId: string) {
  const { data } = await d
    .from("parent_student_links")
    .select("parent:users!parent_student_links_parent_user_id_fkey(id, email, time_zone)")
    .eq("student_user_id", studentUserId);
  type P = { id: string; email: string | null; time_zone: string | null };
  type Row = { parent: P | P[] | null };
  return ((data ?? []) as Row[]).flatMap((r) =>
    Array.isArray(r.parent) ? r.parent : r.parent ? [r.parent] : []
  );
}

/** Where a sent status went. */
export async function wentTo(d: SupabaseClient, bookingId: string): Promise<Channel[] | undefined> {
  const { data } = await d
    .from("status_email_log")
    .select("channels_used")
    .eq("booking_id", bookingId)
    .neq("status", "failed")
    .order("sent_at", { ascending: false })
    .limit(1);
  return ((data ?? []) as { channels_used: Channel[] }[])[0]?.channels_used;
}

/** When the student's next session after this one starts (ISO). Until its hour is over, the session itself
 *  is the next one on the student's page: ended early, it must not be promised to the parents again. */
export async function startOfNext(
  d: SupabaseClient,
  bookingId: string,
  of: { studentId: string; start: string; tutorId: string },
  next: { id: string; at: string } | null
): Promise<string | null> {
  if (next?.id !== bookingId) return next?.at ?? null;
  const { data } = await d
    .from("bookings")
    .select("scheduled_start")
    .eq("student_id", of.studentId)
    .eq("tutor_id", of.tutorId)
    .is("cohort_id", null)
    .eq("status", "scheduled")
    .gt("scheduled_start", of.start)
    .order("scheduled_start")
    .limit(1);
  return ((data ?? []) as { scheduled_start: string }[])[0]?.scheduled_start ?? null;
}
