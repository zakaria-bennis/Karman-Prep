import "server-only";
/* The recordings of a student who is being deleted: our copies go at once. What Zoom still has is deleted by the
 * hourly job (./hour.ts), which copies nothing for a deleted account. */
import type { SupabaseClient } from "@supabase/supabase-js";
import { readAll, readByIds } from "@/lib/db/read-all";
import { missingTable } from "./read";
import { fileOf, recordingStore, type RecordingStore } from "./store";

export async function dropFiles(store: RecordingStore, row: { id: string; parts: unknown[] }) {
  if (row.parts.length) await store.delete(row.parts.map((_, i) => fileOf(row.id, i)));
}

export async function removeCopy(
  db: SupabaseClient,
  store: RecordingStore,
  row: { id: string; parts: unknown[] }
): Promise<void> {
  await dropFiles(store, row);
  const { error } = await db
    .from("session_recordings")
    .update({ state: "gone", parts: [], tries: 0, problem: null, problem_at: null })
    .eq("id", row.id);
  if (error) throw new Error(error.message);
}

/** Every row of these students with a file of ours, a copy that was cut short included. */
export async function copiesOf(
  db: SupabaseClient,
  students: readonly string[]
): Promise<{ id: string; parts: unknown[] }[]> {
  const out: { id: string; parts: unknown[] }[] = [];
  const bookings = await readByIds(students, (some) =>
    readAll<{ id: string }>((from, to) =>
      db.from("bookings").select("id").in("student_id", some).order("id").range(from, to)
    )
  );
  const ids = bookings.map((b) => b.id);
  for (let i = 0; i < ids.length; i += 100) {
    const { data, error } = await db
      .from("session_recordings")
      .select("id, parts")
      .in("booking_id", ids.slice(i, i + 100))
      .neq("parts", "[]");
    if (error && missingTable(error)) return [];
    if (error) throw new Error(`recordings: ${error.message}`);
    out.push(...((data ?? []) as { id: string; parts: unknown[] }[]));
  }
  return out;
}

/** Throws if one could not be deleted. */
export async function removeRecordings(db: SupabaseClient, studentId: string): Promise<void> {
  const rows = await copiesOf(db, [studentId]);
  if (!rows.length) return;
  const store = await recordingStore();
  if (!store) throw new Error("erase recordings: the storage could not be reached");
  for (const row of rows) await removeCopy(db, store, row);
}
