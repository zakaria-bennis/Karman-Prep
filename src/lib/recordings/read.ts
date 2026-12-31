import "server-only";
/* What the screens say of each session's recording, and what the founder's Today says went wrong. */
import type { SupabaseClient } from "@supabase/supabase-js";
import { recordingsOn, viewOf, type RecordingState, type RecordingView } from "./rules";

/** The table is not made yet on this database. */
export const missingTable = (e: { code?: string }) => e.code === "42P01" || e.code === "PGRST205";

/** Only a session that was held has one to show. With the switch off, none, and nothing is read. */
export async function recordingViews(
  db: SupabaseClient,
  sessions: readonly { id: string; status: string }[],
  now: number
): Promise<Map<string, RecordingView>> {
  const out = new Map<string, RecordingView>();
  if (!recordingsOn()) return out;
  const held = sessions.filter((s) => s.status === "completed").map((s) => s.id);
  for (let i = 0; i < held.length; i += 100) {
    const { data, error } = await db
      .from("session_recordings")
      .select("id, booking_id, state, tries, delete_after")
      .in("booking_id", held.slice(i, i + 100));
    if (error) {
      console.error("[recordings] could not be read:", error.message);
      continue;
    }
    type Row = {
      id: string;
      booking_id: string;
      state: RecordingState;
      tries: number;
      delete_after: string;
    };
    for (const r of (data ?? []) as Row[]) {
      const view = viewOf(r, now);
      if (view) out.set(r.booking_id, view);
    }
  }
  return out;
}

export interface Trouble {
  id: string;
  said: string;
  at: string;
  who: string | null;
  /** The student it is about, for their page; none for a class. */
  studentId: string | null;
}

/** Copies and deletes that did not work. Throws when they cannot be read. */
export async function troubles(db: SupabaseClient): Promise<Trouble[]> {
  const { data, error } = await db
    .from("session_recordings")
    .select("id, booking_id, problem, problem_at")
    .not("problem", "is", null)
    // the first time it is simply tried again; one that is over has no second
    .or("tries.gte.2,state.eq.none")
    .order("problem_at", { ascending: false })
    .limit(100);
  if (error) {
    if (missingTable(error)) return [];
    throw new Error(error.message);
  }
  type Row = { id: string; booking_id: string | null; problem: string; problem_at: string };
  const rows = (data ?? []) as Row[];
  const ids = rows.flatMap((r) => r.booking_id ?? []);
  if (!rows.length) return [];
  const bookings = ids.length
    ? await db.from("bookings").select("id, student_id").in("id", ids)
    : { data: [], error: null };
  if (bookings.error) throw new Error(bookings.error.message);
  const student = new Map(
    ((bookings.data ?? []) as { id: string; student_id: string }[]).map((b) => [b.id, b.student_id])
  );
  const people = student.size
    ? await db
        .from("users")
        .select("id, first_name, last_name")
        .in("id", [...new Set(student.values())])
    : { data: [], error: null };
  if (people.error) throw new Error(people.error.message);
  type Name = { id: string; first_name: string | null; last_name: string | null };
  const names = new Map(
    ((people.data ?? []) as Name[]).map((p) => [
      p.id,
      [p.first_name, p.last_name].filter(Boolean).join(" "),
    ])
  );
  return rows.map((r) => {
    const studentId = (r.booking_id && student.get(r.booking_id)) || null;
    return {
      id: r.id,
      said: r.problem,
      at: r.problem_at,
      who: (studentId && names.get(studentId)) || null,
      studentId,
    };
  });
}
