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
import { BLANK, costOf, dailyCap, type SpendJob, type Tokens } from "./spend";

/** Whether today still has room. A record that cannot be read is no room: an AI with no cap could run up
 *  the bill. */
export async function withinCap(
  db: () => SupabaseClient = untypedAdmin,
  now = Date.now()
): Promise<boolean> {
  try {
    const { data, error } = await db().from("ai_spend").select("micros").eq("day", dayKey(now));
    if (error) throw new Error(error.message);
    const spent = ((data ?? []) as { micros: number }[]).reduce((n, r) => n + Number(r.micros), 0);
    if (spent < dailyCap(process.env)) return true;
    console.error("[ai] the day's spending cap is reached");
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
