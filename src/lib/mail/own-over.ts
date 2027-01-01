import "server-only";
/* News of an outside tutor's session that waited to be sent again, and is wrong by now. "rewrite": some of its sessions
 * were canceled, moved, held or set again since; the run writes it anew about what is left (runs/sessions.ts).
 * "over": nothing is left to say. A cancel
 * with nothing left frees its key too: what was set again may be taken back. One that keeps changing gives up as any email that never went does, and shows on the
 * admin's Today. */
import { movedKey } from "@/lib/tutor-portal/own-session-words";
import type { UntypedAdmin } from "@/lib/school/db";
import { rows, slices } from "./runs/kit";
import { atThoseTimes, startKey, type Slot } from "./runs/set-again";

/** Written anew no longer than this after the press. */
const GIVE_UP_MS = 12 * 3_600_000;

/** "parent/own-added:<student>:<when it was pressed>:<reader>" (runs/sessions.ts, post.ts). */
const KEY = /^(?:student|parent)\/own-(added|canceled):([^:]+):(.+):[^:]+$/;

export async function ownNewsOver(
  db: UntypedAdmin,
  key: string
): Promise<"rewrite" | "over" | null> {
  const [, what, student, at] = KEY.exec(key) ?? [];
  if (!what) return null;
  const of = await rows<Slot & { id: string; minutes: number; canceled_at: string | null }>(
    db
      .from("tutor_own_sessions")
      .select("id, tutor_user_id, student_user_id, starts_at, minutes, canceled_at")
      .eq("student_user_id", student)
      .eq(what === "added" ? "created_at" : "canceled_at", at)
      .order("starts_at")
  );
  const left = what === "added" ? await stillAhead(db, of) : await stillGone(db, of);
  if (left === of.length && left > 0) return null;
  const late = Date.now() - Date.parse(at) > GIVE_UP_MS;
  if (left === 0 && (what === "added" || late)) return "over";
  if (late) throw new Error("Its sessions kept changing, so it was never sent.");
  return "rewrite";
}

type Own = Slot & { id: string; minutes: number; canceled_at: string | null };

/** Of those added: how many are still to come, at the time they were set. */
async function stillAhead(db: UntypedAdmin, of: readonly Own[]): Promise<number> {
  const moved = new Set<string>();
  for (const part of slices(of.map((s) => movedKey(s.id))))
    for (const r of await rows<{ key: string }>(db.from("mail_log").select("key").in("key", part)))
      moved.add(r.key);
  return of.filter(
    (s) =>
      !s.canceled_at &&
      !moved.has(movedKey(s.id)) &&
      Date.parse(s.starts_at) + s.minutes * 60_000 > Date.now()
  ).length;
}

/** Of those canceled: how many are the last word on their time, not set again since, nor set again and canceled. */
async function stillGone(db: UntypedAdmin, of: readonly Own[]): Promise<number> {
  const last = Math.max(...of.map((s) => Date.parse(s.canceled_at!)));
  const again = new Set(
    (await atThoseTimes(db, of))
      .filter((s) => !s.canceled_at || Date.parse(s.canceled_at) > last)
      .map(startKey)
  );
  return of.filter((s) => !again.has(startKey(s))).length;
}
