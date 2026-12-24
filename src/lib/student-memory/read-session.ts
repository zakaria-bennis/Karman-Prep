import "server-only";
/*
 * Reads each tutoring session's and class's transcript once, and keeps what it shows about each student
 * (session.ts says what that is). Off unless SESSION_MEMORY=on: families have to be told before a model
 * reads what their child says in a session. A transcript is claimed before it is read, so the webhook and
 * the hourly job never read one twice; one that could not be read is tried again, three times at most.
 * An outside tutor's own sessions are not read here: they are not ours.
 */
import type { SupabaseClient } from "@supabase/supabase-js";
import { askJson } from "@/lib/ai/ask-json";
import { aiReady } from "@/lib/ai/host";
import { untypedAdmin } from "@/lib/school/db";
import {
  roomNotes,
  SESSION_SHAPE,
  SESSION_SYSTEM,
  sessionRead,
  withoutNames,
  type Room,
  type SessionRead,
} from "./session";
import { keepNotes } from "./store";

export const sessionMemoryOn = (env: Record<string, string | undefined>): boolean =>
  env.SESSION_MEMORY === "on" && aiReady(env, "session");

const TRIES = 3;
/** A claim this old was cut off, and may be taken again. */
const CLAIM_MS = 15 * 60_000;
/** Older than this, what it says is no longer news. */
const FRESH_DAYS = 14;
/** One go of the job stays short; the next one takes the rest. */
const AT_ONCE = 5;

type Row = {
  id: string;
  body: string;
  tutor_user_id: string;
  student_user_id: string | null;
  cohort_id: string | null;
  session_id: string | null;
  read_tries: number;
};
type Name = { id: string; first_name: string | null; last_name: string | null };

export type ReadTranscript = (text: string) => Promise<SessionRead | null>;
const read: ReadTranscript = (text) =>
  askJson({
    job: "session",
    schema: sessionRead,
    shape: SESSION_SHAPE,
    system: [SESSION_SYSTEM],
    messages: [{ role: "user", content: `<transcript>\n${text}\n</transcript>` }],
    maxTokens: 12_000,
    timeoutMs: 120_000,
  });

async function roomOf(db: SupabaseClient, row: Row): Promise<Room | null> {
  let ids = row.student_user_id ? [row.student_user_id] : [];
  if (row.cohort_id) {
    const { data, error } = await db
      .from("cohort_members")
      .select("user_id")
      .eq("cohort_id", row.cohort_id)
      .is("left_at", null)
      .limit(60);
    if (error) throw new Error(error.message);
    // whoever missed the class was not taught in it
    const { data: marks } = row.session_id
      ? await db
          .from("class_attendance")
          .select("student_user_id")
          .eq("session_id", row.session_id)
          .eq("present", false)
      : { data: [] };
    const away = new Set(
      ((marks ?? []) as { student_user_id: string }[]).map((m) => m.student_user_id)
    );
    ids = ((data ?? []) as { user_id: string }[])
      .map((m) => m.user_id)
      .filter((id) => !away.has(id));
  }
  if (!ids.length) return null;
  const { data, error } = await db
    .from("users")
    .select("id, first_name, last_name")
    .in("id", [...ids, row.tutor_user_id]);
  if (error) throw new Error(error.message);
  const people = new Map(((data ?? []) as Name[]).map((p) => [p.id, p]));
  const named = (id: string) => ({
    first: people.get(id)?.first_name?.trim() || null,
    last: people.get(id)?.last_name?.trim() || null,
  });
  return {
    tutor: named(row.tutor_user_id),
    students: ids.filter((id) => people.has(id)).map((userId) => ({ userId, ...named(userId) })),
  };
}

async function readOne(db: SupabaseClient, row: Row, ask: ReadTranscript): Promise<boolean> {
  const room = await roomOf(db, row);
  if (room) {
    const said = await ask(withoutNames(row.body, room));
    if (!said) return false;
    const by = Map.groupBy(roomNotes(said, room), (n) => n.userId);
    for (const [userId, notes] of by)
      await keepNotes(userId, row.cohort_id ? "class" : "session", row.id, notes, db);
  }
  const { error } = await db
    .from("session_transcripts")
    .update({ read_at: new Date().toISOString() })
    .eq("id", row.id);
  if (error) throw new Error(error.message);
  return true;
}

/** Reads the transcripts nobody has read yet, a few at a time. Never throws. Answers how many were read. */
export async function readWaiting(
  deps: { db?: SupabaseClient; ask?: ReadTranscript; now?: number } = {}
): Promise<number> {
  if (!sessionMemoryOn(process.env)) return 0;
  const { ask = read, now = Date.now() } = deps;
  let done = 0;
  try {
    const db = deps.db ?? untypedAdmin();
    const stale = new Date(now - CLAIM_MS).toISOString();
    const free = `read_claimed_at.is.null,read_claimed_at.lt.${stale}`;
    const { data, error } = await db
      .from("session_transcripts")
      .select("id, body, tutor_user_id, student_user_id, cohort_id, session_id, read_tries")
      .is("read_at", null)
      .lt("read_tries", TRIES)
      .gte("created_at", new Date(now - FRESH_DAYS * 86_400_000).toISOString())
      .or(free)
      .order("created_at", { ascending: false })
      .limit(AT_ONCE);
    if (error) throw new Error(error.message);
    for (const row of (data ?? []) as Row[]) {
      const { data: mine } = await db
        .from("session_transcripts")
        .update({
          read_claimed_at: new Date(now).toISOString(),
          read_tries: row.read_tries + 1,
        })
        .eq("id", row.id)
        .is("read_at", null)
        .or(free)
        .select("id");
      if (!(mine ?? []).length) continue;
      try {
        if (await readOne(db, row, ask)) done += 1;
      } catch (e) {
        console.error("[student-memory] a transcript could not be read:", (e as Error).message);
      }
    }
  } catch (e) {
    console.error("[student-memory] transcripts could not be looked at:", (e as Error).message);
  }
  return done;
}
