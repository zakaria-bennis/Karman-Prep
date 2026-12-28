import "server-only";
/*
 * How many questions a student may ask in a day, counted on the server. A question is written down before
 * it is counted, so a burst sent at the same moment cannot slip under the limit; one that is refused, or
 * that got no answer, is taken off again. When the count cannot be read the question is refused: an ask
 * bar with no limit could run up the bill. An outside tutor's statuses are counted the same way, under a
 * name of their own ("status-written:<tutor>", src/app/tutor/_portal/code-status-actions.ts).
 */
import type { SupabaseClient } from "@supabase/supabase-js";
import { untypedAdmin } from "@/lib/school/db";
import { addDayKey } from "@/lib/dates/calendar-days";
import { dayKey } from "@/lib/student/streak";

export type Taken =
  | { ok: true; left: number; giveBack: () => Promise<void> }
  | { ok: false; why: "limit" | "error" };

export async function takeAsk(
  studentId: string,
  most: number,
  now: Date = new Date(),
  db: SupabaseClient = untypedAdmin()
): Promise<Taken> {
  const day = dayKey(now.getTime());
  try {
    const added = await db
      .from("question_ask_log")
      .insert({ student_id: studentId, day })
      .select("id")
      .single();
    if (added.error) throw added.error;
    const id = (added.data as { id: number }).id;
    const giveBack = async () => {
      const { error } = await db.from("question_ask_log").delete().eq("id", id);
      if (error) console.error("[question-ask] could not give one back:", error.message);
    };
    // this one's place in the day: of several sent together, only the first ones fit
    const { count, error } = await db
      .from("question_ask_log")
      .select("id", { count: "exact", head: true })
      .eq("student_id", studentId)
      .eq("day", day)
      .lte("id", id);
    if (error || count === null) {
      await giveBack();
      throw error ?? new Error("no count");
    }
    if (count > most) {
      await giveBack();
      return { ok: false, why: "limit" };
    }
    return { ok: true, left: most - count, giveBack };
  } catch (error) {
    console.error("[question-ask] limit could not be checked:", error);
    return { ok: false, why: "error" };
  }
}

/** Only today is ever counted, so older rows go (the daily job, /api/cron/sync-sat-dates). */
export async function dropOldAsks(db: SupabaseClient, now: Date = new Date()): Promise<void> {
  const { error } = await db
    .from("question_ask_log")
    .delete()
    .lt("day", addDayKey(dayKey(now.getTime()), -2));
  if (error) throw new Error(error.message);
}

/** Calls to the model in a day for each one that counts. A photo to be turned, or an answer that failed, is
 *  given back to the student, but it was paid for: this many times over, and the day is used up. */
const TRIES = 3;

/** takeAsk for something that costs money each time it is tried: the student is only charged for what
 *  they got, and what was tried has a limit of its own, which is never given back. */
export async function takePaid(
  studentId: string,
  most: number,
  now: Date = new Date(),
  db: SupabaseClient = untypedAdmin()
): Promise<Taken> {
  const taken = await takeAsk(studentId, most, now, db);
  if (!taken.ok) return taken;
  const tried = await takeAsk(`tried:${studentId}`, most * TRIES, now, db);
  if (tried.ok) return taken;
  await taken.giveBack();
  return tried;
}
