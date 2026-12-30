import "server-only";
/* Who stopped the email the day before a session (session_reminder_stops). No row: they get it. */
import { untypedAdmin } from "@/lib/school/db";

export async function stopSessionReminders(userId: string): Promise<void> {
  const { error } = await untypedAdmin()
    .from("session_reminder_stops")
    .upsert({ user_id: userId }, { onConflict: "user_id", ignoreDuplicates: true });
  if (error) throw error;
}

/** Settings, Email the day before: on takes the stop away. */
export async function setSessionReminders(userId: string, on: boolean): Promise<void> {
  if (!on) return stopSessionReminders(userId);
  const { error } = await untypedAdmin()
    .from("session_reminder_stops")
    .delete()
    .eq("user_id", userId);
  if (error) throw error;
}
