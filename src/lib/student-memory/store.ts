import "server-only";
/*
 * The notes as they are kept (student_notes; the rules are in notes.ts). Reading never breaks a page: a
 * table that cannot be read is a student with no notes. The table is new, so it is read untyped.
 */
import type { SupabaseClient } from "@supabase/supabase-js";
import { addDayKey } from "@/lib/dates/calendar-days";
import { untypedAdmin } from "@/lib/school/db";
import { dayKey } from "@/lib/student/streak";
import { currentSkillId, SKILLS72 } from "@/lib/skills/ids72";
import { knownAs, NOTE_DAYS, type NoteKind, type NoteSource, type StudentNote } from "./notes";

const MOST = 200;
/** As many places as a note remembers it was seen in. */
const SEEN_MOST = 50;
/** Before a question's id in `seen_in` when the note came from the work itself: no AI's answer is behind it,
 *  so it stays when an answer on that question is doubted (takeBack). */
export const WORK_ON = "work:";
const placesIn = (seenIn: readonly string[]) =>
  new Set(seenIn.map((s) => (s.startsWith(WORK_ON) ? s.slice(WORK_ON.length) : s))).size;
const REAL = new Set(SKILLS72.map((s) => s.id));

/** A note as it is kept, and what a read of one asks for. */
export type NoteRow = {
  id: string;
  skill_id: string;
  kind: NoteKind;
  note: string;
  source: NoteSource;
  seen_in: string[];
  last_on: string;
};
export const NOTE_COLUMNS = "id, skill_id, kind, note, source, seen_in, last_on";
/** The first day a note is still read from. */
export const notesSince = (now: number) => addDayKey(dayKey(now), -NOTE_DAYS);
type Kept = StudentNote & { seenIn: string[] };

const ofRow = (r: NoteRow): Kept => ({
  id: r.id,
  skillId: currentSkillId(r.skill_id),
  kind: r.kind,
  note: r.note,
  source: r.source,
  times: placesIn(r.seen_in),
  lastOn: r.last_on,
  seenIn: r.seen_in,
});

async function rowsOf(db: SupabaseClient, userId: string, now: number): Promise<Kept[]> {
  const { data, error } = await db
    .from("student_notes")
    .select(NOTE_COLUMNS)
    .eq("student_user_id", userId)
    .gte("last_on", notesSince(now))
    .order("last_on", { ascending: false })
    .limit(MOST);
  if (error) throw new Error(error.message);
  return notesOf((data ?? []) as NoteRow[]) as Kept[];
}

/** Rows read with the account's others (portal/student-rows.ts), newest first, as notes. Pure. */
export const notesOf = (rows: readonly NoteRow[]): StudentNote[] =>
  rows.map(ofRow).filter((n) => REAL.has(n.skillId));

/** A student's notes of the last weeks, newest first; none when they could not be read. */
export async function readNotes(
  userId: string,
  db: SupabaseClient = untypedAdmin(),
  now = Date.now()
): Promise<StudentNote[]> {
  try {
    return await rowsOf(db, userId, now);
  } catch (error) {
    console.error("[student-memory] could not be read:", (error as Error).message);
    return [];
  }
}

/** users.id of a Clerk id. */
export async function userIdOf(
  clerkId: string,
  db: SupabaseClient = untypedAdmin()
): Promise<string | null> {
  const { data } = await db.from("users").select("id").eq("clerk_id", clerkId).maybeSingle();
  return (data as { id: string } | null)?.id ?? null;
}

export type FreshNote = { skillId: string; kind: NoteKind; note: string };
export type TakenNote = FreshNote & { source: NoteSource };

/**
 * Keeps what was noticed in one place (`seenIn`: a question's id, a transcript's id). A note already known
 * is not written again: the place is added to it, once, so it counts how often it really came back. Throws
 * when it could not be kept, so a transcript is read again later.
 */
export async function keepNotes(
  userId: string,
  source: NoteSource,
  seenIn: string,
  fresh: readonly FreshNote[],
  db: SupabaseClient = untypedAdmin(),
  now = Date.now()
): Promise<void> {
  if (!fresh.length) return;
  const day = dayKey(now);
  const notes = await rowsOf(db, userId, now);
  for (const f of fresh) {
    if (!REAL.has(f.skillId)) continue;
    const known = knownAs(notes, f) as Kept | undefined;
    if (known) {
      if (known.seenIn.includes(seenIn)) continue;
      known.seenIn = [...known.seenIn, seenIn].slice(-SEEN_MOST);
      const { error } = await db
        .from("student_notes")
        .update({ seen_in: known.seenIn, last_on: day })
        .eq("id", known.id);
      if (error) throw new Error(error.message);
      continue;
    }
    const { data, error } = await db
      .from("student_notes")
      .insert({
        student_user_id: userId,
        skill_id: f.skillId,
        kind: f.kind,
        note: f.note,
        source,
        seen_in: [seenIn],
        first_on: day,
        last_on: day,
      })
      .select("id")
      .single();
    if (error) throw new Error(error.message);
    notes.push({
      ...f,
      id: (data as { id: string }).id,
      source,
      times: 1,
      lastOn: day,
      seenIn: [seenIn],
    });
  }
}

/**
 * Takes back what was noticed in one place, because the answer it came from may be wrong. A note seen
 * elsewhere too stays, less this place. Answers with what was taken, so it can be kept again (keepNotes)
 * if the answer turns out right.
 */
export async function takeBack(
  userId: string,
  seenIn: string,
  db: SupabaseClient = untypedAdmin()
): Promise<TakenNote[]> {
  const { data, error } = await db
    .from("student_notes")
    .select(NOTE_COLUMNS)
    .eq("student_user_id", userId)
    .contains("seen_in", [seenIn]);
  if (error) throw new Error(error.message);
  const rows = ((data ?? []) as NoteRow[]).map(ofRow);
  for (const n of rows) {
    const left = n.seenIn.filter((s) => s !== seenIn);
    const notes = db.from("student_notes");
    const gone = await (left.length ? notes.update({ seen_in: left }) : notes.delete()).eq(
      "id",
      n.id
    );
    if (gone.error) throw new Error(gone.error.message);
  }
  return rows.map(({ skillId, kind, note, source }) => ({ skillId, kind, note, source }));
}

/** The skills one transcript says were taught, for the status written from it. */
export async function taughtIn(
  userId: string,
  transcriptId: string,
  db: SupabaseClient = untypedAdmin()
): Promise<string[]> {
  const { data, error } = await db
    .from("student_notes")
    .select("skill_id")
    .eq("student_user_id", userId)
    .eq("kind", "taught")
    .contains("seen_in", [transcriptId]);
  if (error) return [];
  const ids = new Set(
    ((data ?? []) as { skill_id: string }[]).map((r) => currentSkillId(r.skill_id))
  );
  return SKILLS72.filter((s) => ids.has(s.id)).map((s) => s.name);
}
