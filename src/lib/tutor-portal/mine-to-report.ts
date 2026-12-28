// Whose status a session's is: asked by the status page's presses (status-actions.ts) and by the draft
// that POST /api/tutor/status writes (status-asks.ts). Server only, as access.ts is.
import type { SupabaseClient } from "@supabase/supabase-js";
import { createAdminClient } from "@/lib/supabase/server";
import { mayTeach, ownsBooking, type TutorCaller } from "./access";

/** How long after a session its tutor may still write its status once the student is someone else's. */
const HANDOVER_MS = 14 * 86_400_000;

/** The session, when its status is this tutor's to write: they teach the student today, or it was held
 *  just before the student moved on. A status is written from the student's record as it is now. */
export async function mineToReport(caller: TutorCaller, id: string) {
  const booking = await ownsBooking(caller, id);
  if (!booking) return null;
  if (Date.now() - Date.parse(booking.end) < HANDOVER_MS) return booking;
  const { data } = await (createAdminClient() as unknown as SupabaseClient)
    .from("users")
    .select("clerk_id")
    .eq("id", booking.studentId)
    .maybeSingle();
  const student = (data as { clerk_id: string | null } | null)?.clerk_id;
  return student && (await mayTeach(caller, student)) ? booking : null;
}
