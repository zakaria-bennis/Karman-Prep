import "server-only";
/*
 * The student's own day (founder, 2026-12-30): the streak, the Daily 10, Today's list and
 * the study plan (2026-12-31) end at the student's own midnight. Own is
 * the time zone kept with the account, never the device's: until 2026-12-22 the Daily 10 went by the device, and a phone
 * that changed zone opened a second one the same day. The Challenge is one for everyone, so it stays on Central
 * (src/lib/daily-challenge/selection.ts).
 */
import type { SupabaseClient } from "@supabase/supabase-js";
import { safeTimeZone } from "@/lib/daily-ten/day";
import { createAdminClient } from "@/lib/supabase/server";

/** The student's time zone, Central until one is kept. Throws when it could not be read. */
export async function dayZoneOf(clerkId: string): Promise<string> {
  const db = createAdminClient() as unknown as SupabaseClient;
  const { data, error } = await db
    .from("users")
    .select("time_zone")
    .eq("clerk_id", clerkId)
    .maybeSingle();
  if (error) throw new Error(error.message);
  return safeTimeZone((data as { time_zone: string | null } | null)?.time_zone);
}
