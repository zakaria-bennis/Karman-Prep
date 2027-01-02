import "server-only";
import { programEnded } from "@/lib/checkout/cohort-ended";
import { centralDay } from "@/lib/dates/test-day";
import { createAdminClient } from "@/lib/supabase/server";

/** Whether this account already holds another Cohort seat that is paid and not over. Throws when it cannot be read:
 *  the link is then tried again, and a seat never lands on the wrong account. */
export async function hasSeat(clerkUserId: string, ref: string): Promise<boolean> {
  const { data, error } = await createAdminClient()
    .from("seat_reservations")
    .select("program_id")
    .eq("clerk_user_id", clerkUserId)
    .in("status", ["paid", "placed"]);
  if (error) throw new Error(`the seats on the account could not be read: ${error.message}`);
  const today = centralDay(new Date());
  if ((data ?? []).some((s) => !programEnded(s.program_id as string | null, today))) return true;
  const { seatPaidAlready } = await import("@/lib/checkout/cohort-twice");
  return seatPaidAlready(clerkUserId, ref);
}
