import "server-only";
/*
 * A student's place in each lesson, kept on the account (public.lesson_progress). Read with the rest of the
 * portal (portal/load.ts) and written after every step (progress-actions.ts).
 */
import type { SupabaseClient } from "@supabase/supabase-js";
import type { LessonProgress } from "./place";

type Row = { lesson_id: string; place: string | null; parts: string[]; done_at: string | null };
type Read = Row & { updated_at: string };

/** Every lesson the student has opened. A failed read gives none: the lessons still open, from the start,
 *  and what this browser remembers fills in. */
export async function loadLessonProgress(
  db: SupabaseClient,
  userId: string
): Promise<Record<string, LessonProgress>> {
  const { data, error } = await db
    .from("lesson_progress")
    .select("lesson_id, place, parts, done_at, updated_at")
    .eq("user_id", userId)
    .limit(200);
  if (error) {
    console.error("[lessons] progress could not be read", error);
    return {};
  }
  return Object.fromEntries(
    ((data ?? []) as Read[]).map((r) => [
      r.lesson_id,
      {
        place: r.place,
        parts: r.parts,
        done: r.done_at !== null,
        at: Date.parse(r.updated_at),
      },
    ])
  );
}

/** Keeps a place. Parts only ever add up, and a finished lesson stays finished. */
export async function keepLessonProgress(
  db: SupabaseClient,
  userId: string,
  lessonId: string,
  next: Pick<LessonProgress, "place" | "parts" | "done">
): Promise<boolean> {
  const { data, error } = await db
    .from("lesson_progress")
    .select("parts, done_at")
    .eq("user_id", userId)
    .eq("lesson_id", lessonId)
    .maybeSingle();
  if (error) {
    console.error("[lessons] progress could not be read before saving", error);
    return false;
  }
  const before = data as Pick<Row, "parts" | "done_at"> | null;
  const now = new Date().toISOString();
  const saved = await db.from("lesson_progress").upsert(
    {
      user_id: userId,
      lesson_id: lessonId,
      place: next.place,
      parts: [...new Set([...(before?.parts ?? []), ...next.parts])],
      done_at: before?.done_at ?? (next.done ? now : null),
      updated_at: now,
    },
    { onConflict: "user_id,lesson_id" }
  );
  if (saved.error) console.error("[lessons] progress could not be saved", saved.error);
  return !saved.error;
}
