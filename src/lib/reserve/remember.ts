// What a reservation already knows, put on the account that claims it (service.ts, claimReservation).
import { savedTestDate, testDateOpen } from "@/lib/dates/test-day";
import { ensureUserRow } from "@/lib/auth/ensure-user";
import { saveSatDate } from "@/lib/student/save-sat-date";
import { allPrograms } from "./programs";
import type { Reservation } from "./types";

/** What the reservation already knows goes onto the student's account, and the account counts as set
 *  up: the SAT the cohort ends on, the goal, the parent's email and phone. So the portal asks none of
 *  it again, and the older questionnaire (which would also place the student in a class by a date typed
 *  there) is never shown: the founder places a reserved seat by hand. Never fails the claim. */
export async function rememberOnAccount(r: Reservation, clerkUserId: string) {
  try {
    await ensureUserRow(clerkUserId);
    // the SAT the cohort ends on (offer.ts)
    const satDate = allPrograms().find((p) => p.id === r.program_id)?.satDate;
    const goal = Number(r.details?.goalScore);
    const { untypedAdmin } = await import("@/lib/school/db");
    const db = untypedAdmin();
    const { data: me } = await db
      .from("users")
      .select("sat_test_date, onboarding_completed_at")
      .eq("clerk_id", clerkUserId)
      .maybeSingle();
    const rest = {
      ...(goal >= 400 && goal <= 1600 ? { goal_sat_score: goal } : {}),
      parent_email_collected: r.parent_email,
      ...(r.parent_phone ? { parent_phone_collected: r.parent_phone } : {}),
      ...(me?.onboarding_completed_at ? {} : { onboarding_completed_at: new Date().toISOString() }),
    };
    // the cohort's SAT, only while it is still ahead in Central. A saved date stays through its own
    // test day; a passed one is replaced by the cohort's (founder, 2026-12-08; dates/test-day.ts),
    // through the one writer of the date (save-sat-date.ts), so a plan a late package kept ends with it
    if (satDate && testDateOpen(satDate) && !savedTestDate(me?.sat_test_date)) {
      const change = { testType: "sat", testDate: satDate, source: "reserve" } as const;
      const saved = await saveSatDate(clerkUserId, change, rest);
      if (saved.ok) return;
      console.error("[reserve] the cohort's SAT date was not saved:", saved.why);
    }
    const { error } = await db.from("users").update(rest).eq("clerk_id", clerkUserId);
    if (error) throw error;
  } catch (e) {
    console.error("[reserve] could not copy the reservation onto the account", e);
  }
}
