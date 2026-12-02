// ============================================================
// Sends the founder's payment alerts (words: alert-text.ts), once each. The payment page and the
// Stripe webhook can both see the same payment, and Stripe may send an event twice; so every alert
// first claims its key (the checkout, invoice or refund it is about) in `webhook_events`, whose unique
// (source, external_event_id) index lets only the first claim through. The address is the configured
// admin one (tellFounder). Never throws: a failed alert must not fail a payment. Server only.
// ============================================================

import { createAdminClient } from "@/lib/supabase/server";
import { captured, tellFounder } from "@/lib/reserve/notify";
import { FROM, resend } from "@/lib/integrations/resend/client";
import type { AlertText, Buyer } from "./alert-text";

const SOURCE = "billing-alert";
/** Postgres' unique-violation code: the key was claimed before. */
const TAKEN = "23505";

/** True the first time a key is claimed, false every time after (or when it cannot be recorded, so a
 *  database fault never turns into a flood of alerts). */
export async function claimOnce(key: string, kind: string, text?: AlertText): Promise<boolean> {
  const { error } = await createAdminClient()
    .from("webhook_events")
    .insert({
      source: SOURCE,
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

/** Sends one alert, once per key. */
export async function alertOnce(key: string, kind: string, text: AlertText): Promise<void> {
  try {
    if (!(await claimOnce(key, kind, text))) return;
    await tellFounder(text.subject, text.lines);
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

/**
 * An alert that must reach the founder (money to refund, a plan left running): the record is written
 * first, unsent, and marked sent only once the email went. A send that fails throws, so the webhook
 * that called it is retried and the alert goes out then; one already sent is not sent again. The
 * record shows on the admin portal's Today either way.
 */
export async function alertUntilSent(key: string, kind: string, text: AlertText): Promise<void> {
  const db = createAdminClient();
  const { data: found, error: readError } = await db
    .from("webhook_events")
    .select("processed")
    .eq("source", SOURCE)
    .eq("external_event_id", key)
    .maybeSingle();
  if (readError) throw new Error(`the alert record could not be read: ${readError.message}`);
  if ((found as { processed?: boolean } | null)?.processed) return;
  if (!found) {
    const { error } = await db.from("webhook_events").insert({
      source: SOURCE,
      external_event_id: key,
      event_type: kind,
      raw_payload: { key, kind, subject: text.subject, lines: text.lines },
      processed: false,
    });
    if (error && error.code !== TAKEN)
      throw new Error(`the alert could not be recorded: ${error.message}`);
  }
  if (!(await captured(text.subject, text.lines).catch(() => false))) {
    const to = process.env.ADMIN_NOTIFICATION_EMAIL;
    // with no address set up there is no one to email: the record on Today is the alert
    if (to && process.env.RESEND_API_KEY) {
      const sent = await resend.emails.send({
        from: FROM,
        to,
        subject: text.subject,
        text: text.lines.join("\n"),
      });
      const failed = (sent as { error?: { message?: string } | null })?.error;
      if (failed) throw new Error(`the alert email failed: ${failed.message ?? "unknown"}`);
    }
  }
  await db
    .from("webhook_events")
    .update({ processed: true, processed_at: new Date().toISOString() })
    .eq("source", SOURCE)
    .eq("external_event_id", key);
}
