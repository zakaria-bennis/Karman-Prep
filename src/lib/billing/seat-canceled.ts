// The record of a Cohort seat or a Private package the founder canceled in Admin (cancel-seat.ts): one row in
// webhook_events per checkout, whose unique key lets only the first press write it. While it is there, nothing
// Stripe sends later turns the seat on again, sets its payments again, or reads it as paused. Server only.
import { createAdminClient } from "@/lib/supabase/server";

const SOURCE = "seat-canceled";
/** Postgres' unique-violation code: recorded already. */
const TAKEN = "23505";

/** One payment, in cents: what it came to, and how much of it to give back. */
export interface Share {
  /** Stripe's payment. */
  id: string;
  what: string;
  cents: number;
  back: number;
}

export interface Canceled {
  /** When it was canceled, and the admin who did it (users.id). */
  at: string;
  by: string;
  /** Stripe's customer, to finish a cancel that stopped halfway. */
  customer: string | null;
  payments: Share[];
  keptCents: number;
  /** The day Pro opened for it, or opens; null while the class has no day. */
  proDay: string | null;
  proOpen: boolean;
  /** Everything it gave is off. False when the cancel stopped halfway. */
  done: boolean;
}

/** The record of a canceled checkout, or null. Throws when it cannot be read. */
export async function canceledSeat(checkout: string): Promise<Canceled | null> {
  const { data, error } = await createAdminClient()
    .from("webhook_events")
    .select("raw_payload, processed")
    .eq("source", SOURCE)
    .eq("external_event_id", checkout)
    .maybeSingle();
  if (error) throw new Error(`the canceled seat could not be read: ${error.message}`);
  return data
    ? { ...(data.raw_payload as unknown as Omit<Canceled, "done">), done: data.processed }
    : null;
}

/** Keeps the record, unfinished. A second press keeps the first one's. */
export async function keepCanceled(
  checkout: string,
  record: Omit<Canceled, "done">
): Promise<void> {
  const { error } = await createAdminClient()
    .from("webhook_events")
    .insert({
      source: SOURCE,
      external_event_id: checkout,
      event_type: SOURCE,
      raw_payload: JSON.parse(JSON.stringify(record)),
      processed: false,
    });
  if (error && error.code !== TAKEN)
    throw new Error(`the cancel was not recorded: ${error.message}`);
}

/** Marks it finished. True for the one press that finished it. */
export async function finishCanceled(checkout: string): Promise<boolean> {
  const { data, error } = await createAdminClient()
    .from("webhook_events")
    .update({ processed: true, processed_at: new Date().toISOString() })
    .eq("source", SOURCE)
    .eq("external_event_id", checkout)
    .eq("processed", false)
    .select("id");
  if (error) throw new Error(`the cancel was not finished: ${error.message}`);
  return !!data?.length;
}

/** What was paid for every canceled checkout, in cents: the Money page counts the sale at that, and each refund
 *  on its own day. Throws when it cannot be read. */
export async function canceledSales(): Promise<Map<string, number>> {
  const { data, error } = await createAdminClient()
    .from("webhook_events")
    .select("external_event_id, raw_payload")
    .eq("source", SOURCE)
    .limit(1000);
  if (error) throw new Error(`the canceled seats could not be read: ${error.message}`);
  return new Map(
    (data ?? []).map((r) => [
      r.external_event_id ?? "",
      ((r.raw_payload as unknown as Canceled).payments ?? []).reduce((n, p) => n + p.cents, 0),
    ])
  );
}
