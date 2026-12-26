import "server-only";
/*
 * The founder's own log (admin_activity, migration 20261222205000): one line for each thing he settled,
 * changed or called off in the portal. Writing a line never fails the action it records, and a log that
 * cannot be read reads as empty, so everything works before the table is on a database.
 */
import type { AdminUser } from "@/lib/auth/admin-guard";
import { adb, DAY, rows } from "./db";

/** The action of a row he marked done on Today. */
export const SETTLED = "settled";
/** How far back Today looks for what he marked done: longer than any list it hides things from. */
export const SETTLED_DAYS = 60;

export interface Did {
  at: string;
  action: string;
  subject: string;
  words: string;
}

/** Writes one line. Says whether it was kept; never throws. */
export async function logAdmin(
  admin: Pick<AdminUser, "userId">,
  action: string,
  subject: string,
  words: string
): Promise<boolean> {
  try {
    const { error } = await adb()
      .from("admin_activity")
      .insert({ admin_id: admin.userId, action, subject, words: words.slice(0, 300) });
    if (error) console.error("[admin] could not log", action, error.message);
    return !error;
  } catch (err) {
    console.error("[admin] could not log", action, err instanceof Error ? err.message : err);
    return false;
  }
}

/** Takes back the newest "done" on a subject (Undo). */
export async function unsettle(subject: string): Promise<boolean> {
  const { error } = await adb()
    .from("admin_activity")
    .delete()
    .eq("action", SETTLED)
    .eq("subject", subject);
  return !error;
}

/** When each subject was last marked done. */
export async function settledAt(now = Date.now()): Promise<Map<string, string>> {
  const found = await rows<{ subject: string; at: string }>(
    adb()
      .from("admin_activity")
      .select("subject, at")
      .eq("action", SETTLED)
      .gte("at", new Date(now - SETTLED_DAYS * DAY).toISOString())
      .order("at", { ascending: true })
      .limit(5000)
  );
  return new Map(found.map((r) => [r.subject, r.at]));
}

/** What he did since a moment, newest first. */
export async function didSince(since: string, limit = 500): Promise<Did[]> {
  return rows<Did>(
    adb()
      .from("admin_activity")
      .select("at, action, subject, words")
      .gte("at", since)
      .order("at", { ascending: false })
      .limit(limit)
  );
}
