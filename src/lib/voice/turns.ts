import "server-only";
/*
 * Each spoken turn, counted (voice_turns). A turn is written down before it is counted, so a burst sent at
 * the same moment cannot slip under the month's minutes; one over is taken off. One that was heard and got
 * no answer leaves the student's month, and stays in the day's count for everyone, under no student's name.
 * When the count cannot be read the turn is refused, since a voice with no limit could run up the bill. The
 * reply's text waits in the row until it has been read out once.
 */
import type { SupabaseClient } from "@supabase/supabase-js";
import { addDayKey } from "@/lib/dates/calendar-days";
import { readAll } from "@/lib/db/read-all";
import { untypedAdmin } from "@/lib/school/db";
import { dayKey } from "@/lib/student/streak";

/** Whose the turns are that were heard and got no answer. */
export const UNANSWERED = "unanswered";

export type Turn =
  | {
      ok: true;
      id: string;
      /** Seconds left this month before this turn's reply. */
      left: number;
      giveBack: () => Promise<void>;
      /** Heard, with no answer: off the student's month, kept in the day's for everyone. */
      unanswered: () => Promise<void>;
    }
  | { ok: false; why: "limit" | "error" };

export async function takeTurn(
  studentId: string,
  seconds: number,
  most: { student: number; everyone: number },
  now = Date.now(),
  db: SupabaseClient = untypedAdmin()
): Promise<Turn> {
  const day = dayKey(now);
  try {
    const added = await db
      .from("voice_turns")
      .insert({ student_id: studentId, day, seconds: Math.ceil(seconds) })
      .select("id, seq")
      .single();
    if (added.error) throw added.error;
    const { id, seq } = added.data as { id: string; seq: number };
    const giveBack = async () => {
      const { error } = await db.from("voice_turns").delete().eq("id", id);
      if (error) console.error("[voice] a turn was not given back:", error.message);
    };
    const unanswered = async () => {
      const { error } = await db
        .from("voice_turns")
        .update({ student_id: UNANSWERED })
        .eq("id", id);
      if (error) console.error("[voice] a turn was not given back:", error.message);
    };
    try {
      const sum = async (of: "student" | "everyone") => {
        const rows = await readAll<{ seconds: number }>((a, b) => {
          const q = db.from("voice_turns").select("seconds").lte("seq", seq);
          return (
            of === "student"
              ? q.eq("student_id", studentId).gte("day", `${day.slice(0, 7)}-01`)
              : q.eq("day", day)
          )
            .order("seq")
            .range(a, b);
        });
        return rows.reduce((n, r) => n + r.seconds, 0);
      };
      const [mine, all] = await Promise.all([sum("student"), sum("everyone")]);
      if (mine > most.student || all > most.everyone) {
        await giveBack();
        return { ok: false, why: "limit" };
      }
      return { ok: true, id, left: most.student - mine, giveBack, unanswered };
    } catch (error) {
      await giveBack();
      throw error;
    }
  } catch (error) {
    console.error("[voice] minutes could not be counted:", (error as Error).message);
    return { ok: false, why: "error" };
  }
}

/** Keeps the reply until it is read out, and counts the time that takes. */
export async function keepReply(
  id: string,
  reply: string,
  seconds: number,
  db: SupabaseClient = untypedAdmin()
): Promise<boolean> {
  const { error } = await db.from("voice_turns").update({ reply, seconds }).eq("id", id);
  if (error) console.error("[voice] a reply was not kept:", error.message);
  return !error;
}

/** The reply of one of the student's own turns, once: reading it takes it away. */
export async function takeReply(
  studentId: string,
  id: string,
  db: SupabaseClient = untypedAdmin()
): Promise<string | null> {
  const { data } = await db
    .from("voice_turns")
    .select("reply")
    .eq("id", id)
    .eq("student_id", studentId)
    .not("reply", "is", null)
    .maybeSingle();
  const reply = (data as { reply: string } | null)?.reply;
  if (!reply) return null;
  const { data: mine } = await db
    .from("voice_turns")
    .update({ reply: null })
    .eq("id", id)
    .not("reply", "is", null)
    .select("id");
  return (mine ?? []).length ? reply : null;
}

/** The daily job (/api/cron/sync-sat-dates): replies nobody heard go, and rows from before last month. */
export async function dropOldTurns(db: SupabaseClient, now = Date.now()): Promise<void> {
  const today = dayKey(now);
  const [replies, rows] = await Promise.all([
    db.from("voice_turns").update({ reply: null }).lt("day", today).not("reply", "is", null),
    db.from("voice_turns").delete().lt("day", addDayKey(today, -62)),
  ]);
  const error = replies.error ?? rows.error;
  if (error) throw new Error(error.message);
}
