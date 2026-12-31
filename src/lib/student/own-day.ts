import "server-only";
/*
 * The student's own day (founder, 2026-12-30): the streak, the Daily 10, Today's list and
 * the study plan (2026-12-31) end at the student's own midnight. Own is
 * the time zone kept with the account, which follows the device they are on (follow-zone.ts; founder, 2026-12-31). A
 * Daily 10 is kept under its day, so a trip never opens a second one for the same day. The Challenge is one for
 * everyone, so it stays on Central (src/lib/daily-challenge/selection.ts).
 */
import type { SupabaseClient } from "@supabase/supabase-js";
import { safeTimeZone } from "@/lib/daily-ten/day";
import { createAdminClient } from "@/lib/supabase/server";
import { PAST_ZONES, zonesOf } from "./zones";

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

/** The zone they were in at any moment, for the days of the streak. Throws when it could not be read. */
export async function zoneAtOf(clerkId: string): Promise<(at: string) => string> {
  const db = createAdminClient() as unknown as SupabaseClient;
  const { data, error } = await db
    .from("users")
    .select(`time_zone, student_settings(past:prefs->${PAST_ZONES})`)
    .eq("clerk_id", clerkId)
    .maybeSingle();
  if (error) throw new Error(error.message);
  return zonesOf(data as Parameters<typeof zonesOf>[0]);
}
