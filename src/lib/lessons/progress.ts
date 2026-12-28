import "server-only";
/*
 * A student's place in each lesson, kept on the account (public.lesson_progress). Read with the account's
 * other rows (portal/student-rows.ts) and written after every step (progress-actions.ts).
 */
import type { SupabaseClient } from "@supabase/supabase-js";
import { currentSkillId } from "@/lib/skills/ids72";
import { merged, type LessonProgress } from "./place";

type Row = { lesson_id: string; place: string | null; parts: string[]; done_at: string | null };
export type LessonRow = Row & { updated_at: string };
export const LESSON_COLUMNS = "lesson_id, place, parts, done_at, updated_at";

/** Every lesson the student has opened. One finished under a skill that has ended is finished under the skill that
 *  carries on for it; the place left in it is not kept, for that lesson's steps are gone. Pure. */
export const lessonProgressOf = (rows: readonly LessonRow[]): Record<string, LessonProgress> =>
  rows.reduce<Record<string, LessonProgress>>((all, r) => {
    const id = currentSkillId(r.lesson_id);
    const ended = id !== r.lesson_id;
    return merged(all, {
      [id]: {
        place: ended ? null : r.place,
        parts: r.parts,
        done: r.done_at !== null,
        at: ended ? 0 : Date.parse(r.updated_at),
      },
    });
  }, {});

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
