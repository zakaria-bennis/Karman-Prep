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
import { claudeTokens, costOf, dailyCap, type Tokens } from "./spend";

/** Each part that is counted. The first seven stop at the cap. The rest are only counted: a chat that went
 *  quiet could miss a student in danger, and they have limits of their own or are a person's own click. */
export type SpendJob =
  | "tutor"
  | "session"
  | "remix"
  | "work"
  | "contact"
  | "status"
  | "homework"
  | "after-hours"
  | "site-ask"
  | "message-drafts"
  | "score-report";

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
  ok: boolean,
  db: () => SupabaseClient = untypedAdmin,
  now = Date.now()
): Promise<void> {
  try {
    const { error } = await db().rpc("add_ai_spend", {
      p_day: dayKey(now),
      p_job: job,
      p_model: model.slice(0, 80),
      p_failed: ok ? 0 : 1,
      p_tokens_in: tokens.input + (tokens.written ?? 0),
      p_tokens_cached: tokens.cached ?? 0,
      p_tokens_out: tokens.output,
      p_micros: costOf(model, tokens),
    });
    if (error) throw new Error(error.message);
  } catch (error) {
    console.error("[ai] a call's cost was not kept:", (error as Error).message);
  }
}

type ClaudeReply = {
  model: string;
  stop_reason: string | null;
  usage: Parameters<typeof claudeTokens>[0];
};
/** The same for a reply from Claude's own library. */
export const noteClaude = (job: SpendJob, reply: ClaudeReply): Promise<void> =>
  noteSpend(job, reply.model, claudeTokens(reply.usage), reply.stop_reason === "end_turn");
