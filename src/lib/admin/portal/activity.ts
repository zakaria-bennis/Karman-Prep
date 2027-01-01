import "server-only";
/*
 * The founder's own log (admin_activity, migration 20261222205000): one line for each thing he settled,
 * changed or called off in the portal. Writing a line never fails the action it records, and a log that
 * cannot be read reads as empty, so everything works before the table is on a database.
 */
import type { AdminUser } from "@/lib/auth/admin-guard";
import { readAll } from "@/lib/db/read-all";
import { adb, rows } from "./db";

/** The action of a row he marked done on Today. */
export const SETTLED = "settled";
/** The database hands over this many rows at a time. */
const PAGE = 1000;
/** Far more than one person settles in years; it only stops a loop that would never end. */
const MOST_PAGES = 50;

/** Written down so it can be looked up, but nothing that waited on him: Today never counts these as done. */
export const ONLY_KEPT = [
  "role changed",
  "family linked",
  "family unlinked",
  "taken out of class",
  "retake given",
  "plan given",
  "plan ended",
  "billing changed",
  "start voided",
  "pay approval",
  "rate changed",
  "pay held",
  "pay released",
  "class set up",
  "class not set up",
  "class brought back",
  "claim reopened",
  "scholarship refunded",
  "scholarship bonus sent",
  "contact stage",
  "contact owner",
  "contact tag",
  "contact note deleted",
  "question deleted",
  "questions accepted",
  "questions imported",
  "lesson changed",
  "lesson video deleted",
  "questions held back",
  "question edited",
  "chart changed",
  "question pulled",
  "graded questions",
  "flag closed",
  "remix pulled",
  "remix put back",
  "ai switch",
] as const;
export type OnlyKept = (typeof ONLY_KEPT)[number];
const HIDDEN: ReadonlySet<string> = new Set(ONLY_KEPT);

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

/** When each subject was last marked done, however long ago: a call or a warning he dealt with never
 *  comes back because the note of it grew old. */
export async function settledAt(): Promise<Map<string, string>> {
  const last = new Map<string, string>();
  for (let n = 0; n < MOST_PAGES; n++) {
    const page = await rows<{ subject: string; at: string }>(
      adb()
        .from("admin_activity")
        .select("subject, at")
        .eq("action", SETTLED)
        .order("at", { ascending: true })
        .order("id")
        .range(n * PAGE, (n + 1) * PAGE - 1)
    );
    for (const r of page) last.set(r.subject, r.at);
    if (page.length < PAGE) break;
  }
  return last;
}

/** What he settled since a moment, newest first: what Today lists as done. */
export async function didSince(since: string): Promise<Did[]> {
  const all = await readAll<Did>((from, to) =>
    adb()
      .from("admin_activity")
      .select("at, action, subject, words")
      .gte("at", since)
      .order("at", { ascending: false })
      .order("id")
      .range(from, to)
  ).catch(() => []);
  return all.filter((d) => !HIDDEN.has(d.action));
}
