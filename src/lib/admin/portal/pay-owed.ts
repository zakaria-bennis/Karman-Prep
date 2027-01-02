import "server-only";
/*
 * Whether Karman still owes a tutor pay, by the rule erase_staff asks before it deletes one: pay that is recorded
 * and has not reached them, or a payout on its way. Pay on hold counts, unless the founder decided that the session
 * was not held: that is never paid. The caller has checked the admin role.
 */
import { adb } from "./db";

const OWED = ["pending", "requested", "approved", "processing", "failed"];

type Attendance = { outcome: string | null; settled_at: string | null };
type Booking = { status: string; session_attendance: Attendance | Attendance[] | null };

/** The founder settled it: nobody taught, so nobody is paid. */
function notHeld({ session_attendance }: Booking): boolean {
  const [a] = [session_attendance].flat();
  return !!a?.settled_at && (a.outcome === "tutor_absent" || a.outcome === "not_held");
}

/** Throws when it cannot be read: a role is not changed on a guess. */
export async function owesPay(tutorId: string): Promise<boolean> {
  const [sessions, payouts] = await Promise.all([
    adb()
      .from("sessions")
      .select("id, pay_held_at, bookings(status, session_attendance(outcome, settled_at))")
      .eq("tutor_id", tutorId)
      .neq("status", "cancelled")
      .in("payout_status", OWED),
    adb()
      .from("payout_requests")
      .select("id")
      .eq("tutor_user_id", tutorId)
      .is("paid_at", null)
      .is("cancelled_at", null)
      .limit(1),
  ]);
  const failed = sessions.error ?? payouts.error;
  if (failed) throw new Error(failed.message);
  if (payouts.data?.length) return true;
  const owed = (sessions.data ?? []) as { pay_held_at: string | null; bookings: Booking[] }[];
  return owed.some((s) => {
    const held = s.bookings.filter((b) => b.status !== "cancelled");
    return !(s.pay_held_at && held.length && held.every(notHeld));
  });
}
