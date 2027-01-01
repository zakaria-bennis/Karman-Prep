import "server-only";
/*
 * The day's record of what the AI costs (ai_spend): one row a day for each part and model, with how many
 * calls, how many gave no answer, the tokens and the money. Nothing a student said and nobody's name is in
 * it. The cap is read before a call and the cost is written after, so calls made at the same moment can pass
 * it by their own few cents, never by more.
 */
import type { SupabaseClient } from "@supabase/supabase-js";
import { untypedAdmin } from "@/lib/school/db";
import { dayKey } from "@/lib/student/streak";
import { dayStop, type DayStop } from "./day-stop";
import { BLANK, costOf, type SpendJob, type Tokens } from "./spend";

/** What today has cost so far, in millionths of a dollar. Throws when it cannot be read. */
export async function spentToday(
  db: () => SupabaseClient = untypedAdmin,
  now = Date.now()
): Promise<number> {
  const { data, error } = await db().from("ai_spend").select("micros").eq("day", dayKey(now));
  if (error) throw new Error(error.message);
  return ((data ?? []) as { micros: number }[]).reduce((n, r) => n + Number(r.micros), 0);
}

/** Where today stops, by the last count of active students. It reads one small row and counts nobody, and with
 *  no count to be read the stop is the lowest. Never throws. */
export async function stopToday(db: () => SupabaseClient = untypedAdmin): Promise<DayStop> {
  let students: number | null = null;
  try {
    const { data, error } = await db().from("ai_active_students").select("students").maybeSingle();
    if (error) throw new Error(error.message);
    students = (data as { students: number | null } | null)?.students ?? null;
  } catch (error) {
    console.error("[ai] the active students could not be read:", (error as Error).message);
  }
  return dayStop(process.env, students);
}

/** Whether today still has room. A record that cannot be read is no room: an AI with no cap could run up
 *  the bill. */
export async function withinCap(
  db: () => SupabaseClient = untypedAdmin,
  now = Date.now()
): Promise<boolean> {
  try {
    const [spent, stop] = await Promise.all([spentToday(db, now), stopToday(db)]);
    if (spent < stop.micros) return true;
    console.error("[ai] the day's stop on spending is reached");
  } catch (error) {
    console.error("[ai] the day's spending could not be read:", (error as Error).message);
  }
  return false;
}

/** Adds one call to the day. Never throws: an answer already paid for is still given. */
export async function noteSpend(
  job: SpendJob,
  model: string,
  tokens: Tokens,
  /** "blank": it failed with nothing but spaces. */
  ok: boolean | "blank",
  db: () => SupabaseClient = untypedAdmin,
  now = Date.now(),
  /** What it cost, for a model that is not paid by the token (the voice). */
  micros = costOf(model, tokens)
): Promise<void> {
  try {
    const { error } = await db().rpc("add_ai_spend", {
      p_day: dayKey(now),
      p_job: job,
      p_model: `${model.slice(0, 70)}${ok === "blank" ? BLANK : ""}`,
      p_failed: ok === true ? 0 : 1,
      p_tokens_in: tokens.input + (tokens.written ?? 0),
      p_tokens_cached: tokens.cached ?? 0,
      p_tokens_out: tokens.output,
      p_micros: micros,
    });
    if (error) throw new Error(error.message);
  } catch (error) {
    console.error("[ai] a call's cost was not kept:", (error as Error).message);
  }
}

/** The same for the voice, which Cloudflare charges by the minute and the letter. */
export const noteVoice = (model: string, micros: number, ok: boolean): Promise<void> =>
  noteSpend("voice", model, { input: 0, output: 0 }, ok, untypedAdmin, Date.now(), micros);
