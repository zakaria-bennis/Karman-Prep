import "server-only";
/* News of an outside tutor's session that waited to be sent again, and is wrong by now. "rewrite": an "added" with a
 * session canceled or moved since; the run writes it anew about what is left (runs/sessions.ts). "over": a "canceled"
 * whose time was set again. */
import { movedKey } from "@/lib/tutor-portal/own-session-words";
import type { UntypedAdmin } from "@/lib/school/db";
import { rows } from "./runs/kit";

/** "parent/own-added:<student>:<when it was pressed>:<reader>" (runs/sessions.ts, post.ts). */
const KEY = /^(?:student|parent)\/own-(added|canceled):([^:]+):(.+):[^:]+$/;

export async function ownNewsOver(
  db: UntypedAdmin,
  key: string
): Promise<"rewrite" | "over" | null> {
  const [, what, student, at] = KEY.exec(key) ?? [];
  if (!what) return null;
  const of = await rows<{ id: string; starts_at: string; canceled_at: string | null }>(
    db
      .from("tutor_own_sessions")
      .select("id, starts_at, canceled_at")
      .eq("student_user_id", student)
      .eq(what === "added" ? "created_at" : "canceled_at", at)
      .order("starts_at")
  );
  if (what === "added") {
    if (of.some((s) => s.canceled_at) || !of.length) return "rewrite";
    const moved = await rows(
      db
        .from("mail_log")
        .select("key")
        .in(
          "key",
          of.slice(0, 100).map((s) => movedKey(s.id))
        )
    );
    return moved.length > 0 ? "rewrite" : null;
  }
  if (!of.length) return "over";
  const again = await rows(
    db
      .from("tutor_own_sessions")
      .select("id")
      .eq("student_user_id", student)
      .eq("starts_at", of[0].starts_at)
      .is("canceled_at", null)
      .limit(1)
  );
  return again.length > 0 ? "over" : null;
}
