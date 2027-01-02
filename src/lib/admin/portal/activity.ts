import "server-only";
/*
 * The founder's own log (admin_activity, migration 20261222205000): one line for each thing he settled,
 * changed or called off in the portal. Writing a line never fails the action it records, and a log that
 * cannot be read reads as empty, so everything works before the table is on a database.
 */
import type { AdminUser } from "@/lib/auth/admin-guard";
import { readAll } from "@/lib/db/read-all";
import { adb, fullName, rows } from "./db";

/** The action of a row he marked done on Today. */
export const SETTLED = "settled";
/** The database hands over this many rows at a time. */
const PAGE = 1000;
/** Far more than one person settles in years; it only stops a loop that would never end. */
const MOST_PAGES = 50;

/** Written down so it can be looked up, but nothing that waited on him: Today never counts these in its ring. */
export const ONLY_KEPT = [
  "role changed",
  "family linked",
  "family unlinked",
  "taken out of class",
  "tutor taken away",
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
  "question put back",
  "graded questions",
  "flag closed",
  "report brought back",
  "remix pulled",
  "remix put back",
  "ai switch",
] as const;
export type OnlyKept = (typeof ONLY_KEPT)[number];
/** Of those, the ones that change what a person has or may do: Today lists them among what was done. */
const LISTED: ReadonlySet<string> = new Set([
  "role changed",
  "plan given",
  "plan ended",
  "taken out of class",
  "tutor taken away",
  "family linked",
  "family unlinked",
  "retake given",
] satisfies OnlyKept[]);
const KEPT: ReadonlySet<string> = new Set(ONLY_KEPT);

export interface Did {
  at: string;
  action: string;
  subject: string;
  words: string;
  /** Which admin did it (users.id). */
  admin_id?: string | null;
  /** It settled something that waited on him, so the ring counts it. */
  waited: boolean;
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

/** What was settled or changed since a moment, newest first: what Today lists as done. */
export async function didSince(since: string): Promise<Did[]> {
  const all = await readAll<Omit<Did, "waited">>((from, to) =>
    adb()
      .from("admin_activity")
      .select("at, admin_id, action, subject, words")
      .gte("at", since)
      .order("at", { ascending: false })
      .order("id")
      .range(from, to)
  ).catch(() => []);
  return all
    .filter((d) => !KEPT.has(d.action) || LISTED.has(d.action))
    .map((d) => ({ ...d, waited: !KEPT.has(d.action) }));
}

/** The admins' names, by their id. One whose name cannot be read is not in it. */
export async function adminNames(
  ids: ReadonlyArray<string | null | undefined>
): Promise<Map<string, string>> {
  const some = [...new Set(ids.flatMap((id) => id ?? []))];
  if (!some.length) return new Map();
  const people = await rows<{ id: string; first_name: string; last_name: string; email: string }>(
    adb().from("users").select("id, first_name, last_name, email").in("id", some)
  );
  return new Map(people.map((u) => [u.id, fullName(u)]));
}
