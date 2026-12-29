import "server-only";
/*
 * The Private hours a student still has to use before a Cohort seat (founder, 2026-12-29: "private
 * students must use all their credits before they join a cohort"). Every step that sells a seat, and the
 * founder's alert after one is paid, ask this one function.
 *
 * It is the Schedule's own count (bookings/state.ts), never a second one: the hours of every package in
 * force and those bought on the Schedule, less the sessions held. A session booked for later is not held
 * yet, so its hours still count here. A revoked package and refunded hours do not.
 */
import type { SupabaseClient } from "@supabase/supabase-js";
import { hoursNotHeld } from "@/lib/bookings/rules";
import { loadStudentBookings } from "@/lib/bookings/state";
import { createAdminClient } from "@/lib/supabase/server";

export interface HoursToUse {
  /** Hours not held yet, booked ones included. */
  total: number;
  /** Of those, the hours already booked. */
  booked: number;
}

/** The student's hours still to use, or null when there are none. Throws when they cannot be read, so a
 *  seat is never sold on a guess. */
export async function hoursToUse(studentClerkId: string): Promise<HoursToUse | null> {
  const db = createAdminClient() as unknown as SupabaseClient;
  const { data, error } = await db
    .from("users")
    .select("id")
    .eq("clerk_id", studentClerkId)
    .maybeSingle();
  if (error) throw new Error(`the account could not be read: ${error.message}`);
  const studentUuid = (data as { id: string } | null)?.id;
  if (!studentUuid) return null;
  const { hours } = await loadStudentBookings(
    db,
    { studentUuid, clerkId: studentClerkId, pack: "private-10" },
    Date.now(),
    { strict: true, grantsOnly: true }
  );
  return hoursNotHeld(hours) ? { total: hours.total - hours.used, booked: hours.booked } : null;
}
