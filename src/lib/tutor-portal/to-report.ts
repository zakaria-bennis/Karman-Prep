// Whose status a session's is to write. Used by the tutor's actions and by POST /api/tutor/status.
import type { SupabaseClient } from "@supabase/supabase-js";
import { createAdminClient } from "@/lib/supabase/server";
import { mayTeach, ownsBooking, type TutorCaller } from "./access";

/** How long after a session its tutor may still write its status once the student is someone else's. */
const HANDOVER_MS = 14 * 86_400_000;

/** Whether they teach this student (users.id) today. */
export async function stillTeaches(caller: TutorCaller, studentId: string): Promise<boolean> {
  const { data } = await (createAdminClient() as unknown as SupabaseClient)
    .from("users")
    .select("clerk_id")
    .eq("id", studentId)
    .maybeSingle();
  const student = (data as { clerk_id: string | null } | null)?.clerk_id;
  return !!student && (await mayTeach(caller, student));
}

/** The session, when its status is this tutor's to write: they teach the student today, or it was held
 *  just before the student moved on. Then it is written from that session alone (former-view.ts). */
export async function mineToReport(caller: TutorCaller, id: string) {
  const booking = await ownsBooking(caller, id);
  if (!booking) return null;
  if (Date.now() - Date.parse(booking.end) < HANDOVER_MS) return booking;
  return (await stillTeaches(caller, booking.studentId)) ? booking : null;
}
