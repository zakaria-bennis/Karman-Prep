// ============================================================
// Sends the founder's payment alerts (words: alert-text.ts), once each. The payment page and the
// Stripe webhook can both see the same payment, and Stripe may send an event twice; so every alert
// first claims its key (the checkout, invoice or refund it is about) in `webhook_events`, whose unique
// (source, external_event_id) index lets only the first claim through. The address is the configured
// admin one. A send that fails keeps its record, unsent: the hourly job tries it again
// (sendWaitingAlerts). alertOnce never throws: a failed alert must not fail a payment. Server only.
// ============================================================

import { withAddress } from "@/lib/mail/kinds";
import { createAdminClient } from "@/lib/supabase/server";
import { captured } from "@/lib/mail/capture";
import { FROM, resend } from "@/lib/integrations/resend/client";
import type { AlertText, Buyer } from "./alert-text";

const SOURCE = "billing-alert";
/** Postgres' unique-violation code: the key was claimed before. */
const TAKEN = "23505";

/** True the first time a key is claimed, false every time after (or when it cannot be recorded, so a
 *  database fault never turns into a flood of alerts). */
export async function claimOnce(
  key: string,
  kind: string,
  text?: AlertText,
  source: string = SOURCE
): Promise<boolean> {
  const { error } = await createAdminClient()
    .from("webhook_events")
    .insert({
      source,
      external_event_id: key,
      event_type: kind,
      // the alert's words are kept with it, so the admin portal's Today can list what came in
      raw_payload: text ? { key, kind, subject: text.subject, lines: text.lines } : { key, kind },
      processed: true,
      processed_at: new Date().toISOString(),
    });
  if (!error) return true;
  if (error.code !== TAKEN) console.error("[billing] could not record an alert", error.message);
  return false;
}

/** Gives a key back after a send that failed, so the next try can claim it. */
export async function releaseClaim(key: string, source: string = SOURCE): Promise<void> {
  const { error } = await createAdminClient()
    .from("webhook_events")
    .delete()
    .eq("source", source)
    .eq("external_event_id", key);
  if (error) console.error("[billing] a claim was not given back", error.message);
}

/** The alert could not even be written down, so the hourly job has nothing to send. */
class NotRecorded extends Error {}

/** Sends one alert, once per key. False when it could not be written down either: nobody will hear of it unless the
 *  caller asks again. One that is written down and not sent goes out with the hourly job. */
export async function alertOnce(key: string, kind: string, text: AlertText): Promise<boolean> {
  try {
    await alertUntilSent(key, kind, text);
    return true;
  } catch (e) {
    console.error("[billing] alert failed", e);
    return !(e instanceof NotRecorded);
  }
}

/** Where the email of a grouped alert is claimed: kept apart, so it never lists on Today. */
const GROUP_SOURCE = "alert-group";

/** One alert per item, recorded under `source`, but one email per `group` (a window of time): a
 *  burst of the same kind is one email, whose words say where the rest are. Never throws. */
export async function alertGrouped(
  key: string,
  group: string,
  kind: string,
  text: AlertText,
  source: string = SOURCE
): Promise<void> {
  try {
    if (!(await claimOnce(key, kind, text, source))) return;
    await sendUntilSent(GROUP_SOURCE, group, `${kind}-email`, text, founder());
  } catch (e) {
    console.error("[billing] alert failed", e);
  }
}

/** Who an account is, for an alert. `phone` is the one given with the payment, when there is one. */
export async function buyerOf(clerkId: string | null, phone: string | null = null): Promise<Buyer> {
  const none: Buyer = { name: null, email: null, phone, role: null };
  if (!clerkId) return none;
  try {
    const { data } = await createAdminClient()
      .from("users")
      .select("first_name, last_name, email, role")
      .eq("clerk_id", clerkId)
      .maybeSingle();
    if (!data) return none;
    const name = [data.first_name, data.last_name].filter(Boolean).join(" ") || null;
    return { name, email: data.email, phone, role: data.role };
  } catch {
    return none;
  }
}

/** How long one sender holds an alert before another may try it (a sender that died mid-send). */
const CLAIM_MS = 2 * 60_000;

/**
 * An alert that must reach the founder (money to refund, a plan left running): the record is written
 * first, unsent. A sender then claims it with a conditional update (only an unsent record no one else
 * holds), so two callers at once send one email; the record is marked sent only once the email went.
 * A send that fails releases the claim and throws, so the webhook that called it is retried and the
 * alert goes out then. The record shows on the admin portal's Today either way.
 */
async function sendUntilSent(
  source: string,
  key: string,
  kind: string,
  text: AlertText,
  to: string | null
): Promise<void> {
  const db = createAdminClient();
  const { error: insertError } = await db.from("webhook_events").insert({
    source,
    external_event_id: key,
    event_type: kind,
    raw_payload: { key, kind, subject: text.subject, lines: text.lines },
    processed: false,
  });
  if (insertError && insertError.code !== TAKEN)
    throw new NotRecorded(`the alert could not be recorded: ${insertError.message}`);
  const now = new Date();
  const stale = new Date(now.getTime() - CLAIM_MS).toISOString();
  const { data: claimed, error: claimError } = await db
    .from("webhook_events")
    .update({ processed_at: now.toISOString() })
    .eq("source", source)
    .eq("external_event_id", key)
    .eq("processed", false)
    .or(`processed_at.is.null,processed_at.lt.${stale}`)
    .select("raw_payload");
  if (claimError) throw new Error(`the alert could not be claimed: ${claimError.message}`);
  if (!claimed?.length) {
    // sent already: done. Another caller is sending it now: not done until that send lands, so this
    // caller fails (the webhook is retried, and takes the alert over if that sender died)
    const { data: row, error: readError } = await db
      .from("webhook_events")
      .select("processed")
      .eq("source", source)
      .eq("external_event_id", key)
      .maybeSingle();
    if (readError) throw new Error(`the alert could not be read: ${readError.message}`);
    if ((row as { processed?: boolean } | null)?.processed) return;
    throw new Error("the alert is being sent by another caller; not sent yet");
  }
  // the words kept with the record, so a second try is the same email to the letter, and the provider
  // drops it if the first one did go out (its idempotency key, below)
  const kept = claimed[0].raw_payload as Partial<AlertText> | null;
  const { subject, lines } = kept?.subject && kept.lines ? (kept as AlertText) : text;
  const release = () =>
    db
      .from("webhook_events")
      .update({ processed_at: null })
      .eq("source", source)
      .eq("external_event_id", key)
      .eq("processed", false);
  try {
    if (
      !(await captured(subject, lines, source === SOURCE ? undefined : (to ?? undefined)).catch(
        () => false
      ))
    ) {
      // with no address set up there is no one to email: the record on Today is the alert
      if (to && process.env.RESEND_API_KEY) {
        const text = lines.join("\n");
        const buyers = source !== SOURCE;
        const sent = await resend.emails.send(
          { from: FROM, to, subject, text: buyers ? withAddress(text) : text },
          { idempotencyKey: `${source}:${key}` }
        );
        const failed = (sent as { error?: { message?: string } | null })?.error;
        if (failed) throw new Error(`the alert email failed: ${failed.message ?? "unknown"}`);
      }
    }
  } catch (error) {
    await release();
    throw error;
  }
  const { error: doneError } = await db
    .from("webhook_events")
    .update({ processed: true, processed_at: new Date().toISOString() })
    .eq("source", source)
    .eq("external_event_id", key);
  if (doneError) throw new Error(`the alert was sent but not marked sent: ${doneError.message}`);
}

const founder = () => process.env.ADMIN_NOTIFICATION_EMAIL ?? null;

export async function alertUntilSent(key: string, kind: string, text: AlertText): Promise<void> {
  return sendUntilSent(SOURCE, key, kind, text, founder());
}

/** How far back a founder's alert that was not sent is still worth sending. */
const WAITING_MS = 3 * 86_400_000;

/** Every founder's alert whose email failed is tried again (the hourly job). Never throws. */
export async function sendWaitingAlerts(now: Date = new Date()): Promise<number> {
  try {
    const { data, error } = await createAdminClient()
      .from("webhook_events")
      .select("source, external_event_id, event_type, raw_payload")
      .in("source", [SOURCE, GROUP_SOURCE])
      .eq("processed", false)
      .gte("received_at", new Date(now.getTime() - WAITING_MS).toISOString())
      .limit(50);
    if (error) throw new Error(error.message);
    let sent = 0;
    for (const row of data ?? []) {
      if (!row.external_event_id) continue;
      const text = row.raw_payload as unknown as AlertText;
      try {
        await sendUntilSent(
          row.source,
          row.external_event_id,
          row.event_type ?? "alert",
          text,
          founder()
        );
        sent += 1;
      } catch (e) {
        console.error("[billing] a waiting alert was not sent", e);
      }
    }
    return sent;
  } catch (e) {
    console.error("[billing] the waiting alerts were not read", e);
    return 0;
  }
}

/** The same, to a buyer (a refund they must hear of). Kept apart from the founder's alerts on Today. */
export async function emailBuyerUntilSent(key: string, to: string, text: AlertText): Promise<void> {
  return sendUntilSent("buyer-notice", key, "buyer-notice", text, to);
}
