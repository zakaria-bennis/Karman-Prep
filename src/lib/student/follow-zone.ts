import "server-only";
/*
 * The time zone of the device a person is on, kept with their account when it differs from the one kept (founder,
 * 2026-12-31: "always just wherever the student is or the parent is", and never by the IP address, which a VPN
 * changes). Every email and every day of theirs goes by users.time_zone, so it follows them when they travel.
 */
import type { SupabaseClient } from "@supabase/supabase-js";
import { livedZone } from "@/lib/mail/session-at";
import { mergePrefs } from "@/lib/portal/own-student";
import { createAdminClient } from "@/lib/supabase/server";
import { PAST_ZONES, withPastZone } from "./zones";

type Row = { id: string; role: string | null; time_zone: string | null };

/** The zone now kept, or null when what the browser said is no place (some private browsers always say UTC). */
export async function followZone(
  clerkId: string,
  said: string,
  now = new Date()
): Promise<string | null> {
  const zone = said.length <= 64 ? livedZone(said) : null;
  if (!zone) return null;
  const db = createAdminClient() as unknown as SupabaseClient;
  const { data, error } = await db
    .from("users")
    .select("id, role, time_zone")
    .eq("clerk_id", clerkId)
    .maybeSingle();
  if (error || !data) throw new Error("The time zone could not be read");
  const who = data as Row;
  if (who.time_zone === zone) return zone;
  // the days a student has practiced stay where they were (zones.ts). Kept first: with this unsaved, the zone waits
  if (who.time_zone && who.role === "student") {
    const { data: settings, error: unread } = await db
      .from("student_settings")
      .select(`past:prefs->${PAST_ZONES}`)
      .eq("user_id", who.id)
      .maybeSingle();
    if (unread) throw new Error("The time zones before could not be read");
    const past = withPastZone((settings as { past?: unknown } | null)?.past, who.time_zone, now);
    const kept = await mergePrefs(who.id, { [PAST_ZONES]: past });
    if (!kept.ok) throw new Error(kept.error);
  }
  const { error: unsaved } = await db.from("users").update({ time_zone: zone }).eq("id", who.id);
  if (unsaved) throw new Error("The time zone could not be saved");
  return zone;
}
