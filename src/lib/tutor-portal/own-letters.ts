// What an outside tutor wrote to parents about no session on their Schedule, in the last two weeks: kept as the
// parents' note alone, so the notes that are a session's own status are left out. Server only; the caller is checked.
import "server-only";
import type { SupabaseClient } from "@supabase/supabase-js";
import { createAdminClient } from "@/lib/supabase/server";
import type { OwnLetter } from "./types";

const DAY = 86_400_000;
const MINUTE = 60_000;
/** The most shown, the newest first. */
const MOST = 50;
const db = () => createAdminClient() as unknown as SupabaseClient;

/** The newest first; none when they can't be read, and the page still opens. */
export async function ownLetters(
  tutorUserId: string,
  studentIds: readonly string[],
  now: number
): Promise<OwnLetter[]> {
  if (studentIds.length === 0) return [];
  const since = new Date(now - 14 * DAY).toISOString();
  const [notes, sent] = await Promise.all([
    db()
      .from("parent_session_notes")
      .select("id, student_user_id, body, created_at")
      .eq("tutor_user_id", tutorUserId)
      .in("student_user_id", [...studentIds])
      .gte("created_at", since)
      .order("created_at", { ascending: false })
      .limit(1000),
    db()
      .from("tutor_own_sessions")
      .select("student_user_id, status_sent_text, status_sent_at")
      .eq("tutor_user_id", tutorUserId)
      .gte("status_sent_at", new Date(now - 15 * DAY).toISOString())
      .limit(1000),
  ]);
  const error = notes.error ?? sent.error;
  if (error) {
    console.error("[tutor portal] the letters to parents could not be read:", error.message);
    return [];
  }
  const sessions = (sent.data ?? []) as {
    student_user_id: string;
    status_sent_text: string | null;
    status_sent_at: string;
  }[];
  return (
    (notes.data ?? []) as {
      id: string;
      student_user_id: string;
      body: string;
      created_at: string;
    }[]
  )
    .filter(
      (n) =>
        !sessions.some(
          (x) =>
            x.student_user_id === n.student_user_id &&
            (x.status_sent_text === null
              ? // its words weren't kept: its note is the one of the same moment
                Math.abs(Date.parse(x.status_sent_at) - Date.parse(n.created_at)) < MINUTE
              : x.status_sent_text === n.body)
        )
    )
    .slice(0, MOST)
    .map((n) => ({ id: n.id, studentId: n.student_user_id, at: n.created_at, text: n.body }));
}
