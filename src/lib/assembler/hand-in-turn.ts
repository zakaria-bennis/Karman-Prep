/*
 * Server only. A student's time trials are graded one at a time, so what the plan has left and the
 * hour's pace (runs.ts, submitSection) are read after the round before it is counted. The turn is one
 * row in webhook_events, whose unique (source, external_event_id) index lets one request hold it; it is
 * given back when the grading ends, and one left behind by a request that stopped is taken over.
 */
import "server-only";
import type { SupabaseClient } from "@supabase/supabase-js";
import { createAdminClient } from "@/lib/supabase/server";

const SOURCE = "trial-hand-in";
/** Postgres' unique-violation code: another request holds the turn. */
const TAKEN = "23505";
/** How old a turn is before another request may take it over: far longer than any grading. */
export const STALE_MS = 60_000;
/** How long a request waits for its turn before the student is asked to try again. */
const WAIT_MS = 12_000;
const STEP_MS = 200;

const turns = () =>
  (createAdminClient() as unknown as SupabaseClient).from("webhook_events" as string);

async function take(studentId: string, by: string): Promise<boolean> {
  const now = Date.now();
  const { error } = await turns().insert({
    source: SOURCE,
    external_event_id: studentId,
    event_type: SOURCE,
    raw_payload: { by },
    processed: true,
    processed_at: new Date(now).toISOString(),
  });
  if (!error) return true;
  if (error.code !== TAKEN) throw new Error("Run could not be saved");
  await turns()
    .delete()
    .eq("source", SOURCE)
    .eq("external_event_id", studentId)
    .lt("processed_at", new Date(now - STALE_MS).toISOString());
  return false;
}

/** Runs `work` once no other request is grading a time trial of this student's. */
export async function inHandInTurn<T>(studentId: string, work: () => Promise<T>): Promise<T> {
  const by = crypto.randomUUID();
  const until = Date.now() + WAIT_MS;
  while (!(await take(studentId, by))) {
    if (Date.now() >= until) throw new Error("Another time trial is still being graded");
    await new Promise((go) => setTimeout(go, STEP_MS));
  }
  try {
    return await work();
  } finally {
    // only its own turn; one that could not be given back goes stale
    const { error } = await turns()
      .delete()
      .eq("source", SOURCE)
      .eq("external_event_id", studentId)
      .eq("raw_payload->>by", by);
    if (error) console.error("[time trial] the turn was not given back:", error.message);
  }
}
