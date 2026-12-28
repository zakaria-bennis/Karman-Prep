// What a dispute keeps off while the payer's bank decides (disputes.ts). Each open dispute has one row in
// webhook_events, whose key names what it holds, a checkout (its plan grant) or a Stripe subscription, and
// then the dispute: a checkout's id is longer than the table's short columns take. A grant it
// turned off is dated with the dispute's own time, so settling it gives back only what it took, never
// something a refund, the founder or a missed installment took. Server only.
import { createAdminClient } from "@/lib/supabase/server";

const SOURCE = "dispute-hold";
/** Postgres' unique-violation code: held already. */
const TAKEN = "23505";

const keyOf = (ref: string, dispute: string) => `${ref}:${dispute}`;

/** The date a dispute (Unix seconds) puts on what it turns off. */
export const markOf = (created: number) => new Date(created * 1000).toISOString();

export async function addHold(dispute: string, ref: string, mark: string): Promise<void> {
  const { error } = await createAdminClient()
    .from("webhook_events")
    .insert({
      source: SOURCE,
      external_event_id: keyOf(ref, dispute),
      event_type: "dispute-hold",
      raw_payload: {},
      processed: true,
      processed_at: mark,
    });
  if (error && error.code !== TAKEN) throw new Error(`a hold was not kept: ${error.message}`);
}

export async function dropHold(dispute: string): Promise<void> {
  const { error } = await createAdminClient()
    .from("webhook_events")
    .delete()
    .eq("source", SOURCE)
    .like("external_event_id", keyOf("%", dispute));
  if (error) throw new Error(`a hold was not dropped: ${error.message}`);
}

/** The mark of a dispute that holds this now, other than `except`; null when none does. */
export async function heldBy(ref: string, except = ""): Promise<string | null> {
  const { data, error } = await createAdminClient()
    .from("webhook_events")
    .select("processed_at")
    .eq("source", SOURCE)
    .like("external_event_id", keyOf(ref, "%"))
    .neq("external_event_id", keyOf(ref, except))
    .order("processed_at")
    .limit(1)
    .maybeSingle();
  if (error) throw new Error(`the holds were not read: ${error.message}`);
  return data?.processed_at ?? null;
}
