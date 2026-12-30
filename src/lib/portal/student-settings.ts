// The student's settings (student_settings: prefs, welcomed_at): they come with the account's row, which the
// student layout reads the moment it knows who is signed in (student/account.ts), for the light or dark it
// puts on the page before the loading frame paints (StudentModeScript.tsx); the page (load.ts) reads the
// same answer for everything else. A failed read is no settings, as before.
import "server-only";
import { accountRow } from "@/lib/student/account";

export type StudentSettings = {
  prefs: Record<string, unknown> | null;
  welcomed_at: string | null;
  /** The email the day before a session: a row in session_reminder_stops, which the email itself obeys,
   *  also after the link in it. */
  remindEmail: boolean;
} | null;

export async function studentSettings(clerkId: string): Promise<StudentSettings> {
  const account = await accountRow(clerkId).catch(() => null);
  // one row for one account: PostgREST answers it as an object, or as a one-row list
  const held = account?.student_settings;
  const row = (Array.isArray(held) ? held[0] : held) as
    | { prefs?: unknown; welcomed_at?: unknown }
    | null
    | undefined;
  if (!account) return null;
  return {
    prefs: (row?.prefs as Record<string, unknown> | null) ?? null,
    welcomed_at: (row?.welcomed_at as string | null) ?? null,
    remindEmail: ![account.session_reminder_stops ?? []].flat().length,
  };
}
