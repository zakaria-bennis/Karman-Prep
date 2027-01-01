import "server-only";
/*
 * The parent's daily email time, in public.parent_email_settings (migration
 * 20261112200000_parent_daily_email.sql). No row means the default (8 PM); a NULL time means off.
 * The time zone it is counted in is the parent's own users.time_zone.
 * Callers pass the signed-in parent's own users.id.
 */
import { untypedAdmin, type UntypedAdmin } from "@/lib/school/db";
import { chunks } from "@/lib/tutor-portal/paged";
import { effectiveDailyEmailTime, type DailyEmailChoice } from "./daily-email-schedule";

/** The saved times: a string, null for off, no entry when nothing is saved. A failed read throws: read as
 *  "nothing saved" it would email a parent who switched the email off. */
export async function readDailyEmailTimes(
  parentUserIds: readonly string[],
  supabase: UntypedAdmin = untypedAdmin()
): Promise<Map<string, string | null>> {
  const out = new Map<string, string | null>();
  // every parent in one read is too long an address, and past 1,000 rows the rest would be missing
  for (const ids of chunks(parentUserIds)) {
    const { data, error } = await supabase
      .from("parent_email_settings")
      .select("parent_user_id, daily_email_time")
      .in("parent_user_id", ids);
    if (error) throw error;
    for (const row of (data ?? []) as { parent_user_id: string; daily_email_time: string | null }[])
      out.set(row.parent_user_id, row.daily_email_time);
  }
  return out;
}

export async function readDailyEmailChoice(parentUserId: string): Promise<DailyEmailChoice> {
  const saved = await readDailyEmailTimes([parentUserId]);
  return effectiveDailyEmailTime(saved.has(parentUserId) ? saved.get(parentUserId) : undefined);
}

export async function saveDailyEmailChoice(
  parentUserId: string,
  choice: DailyEmailChoice
): Promise<void> {
  const { error } = await untypedAdmin().from("parent_email_settings").upsert(
    {
      parent_user_id: parentUserId,
      daily_email_time: choice,
      updated_at: new Date().toISOString(),
    },
    { onConflict: "parent_user_id" }
  );
  if (error) throw error;
}

/** The zone the parent's times are in: the daily email and the daily report both read it. */
export async function saveParentTimeZone(parentUserId: string, timeZone: string): Promise<void> {
  const { error } = await untypedAdmin()
    .from("users")
    .update({ time_zone: timeZone })
    .eq("id", parentUserId);
  if (error) throw error;
}
