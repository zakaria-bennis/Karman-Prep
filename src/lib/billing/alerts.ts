// ============================================================
// Sends the founder's payment alerts (words: alert-text.ts), once each. The payment page and the
// Stripe webhook can both see the same payment, and Stripe may send an event twice; so every alert
// first claims its key (the checkout, invoice or refund it is about) in `webhook_events`, whose unique
// (source, external_event_id) index lets only the first claim through. The address is the configured
// admin one (tellFounder). Never throws: a failed alert must not fail a payment. Server only.
// ============================================================

import { createAdminClient } from "@/lib/supabase/server";
import { tellFounder } from "@/lib/reserve/notify";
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
