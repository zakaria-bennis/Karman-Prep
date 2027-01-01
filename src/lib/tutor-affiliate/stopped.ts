// When a tutor plan that is off today stopped running: the day a dispute paused it, or the day the renewal
// failed that was never paid. Its row says only that it is off, so a student taken off while it still ran
// would be judged as if it never had (rules.ts, affiliateRanAt). Server only.
import { heldBy } from "@/lib/billing/holds";
import { subscriptionLine } from "@/lib/billing/renewal-text";
import { createAdminClient } from "@/lib/supabase/server";
import { stoppedAtOf } from "./rules";

/** The first time the plan's latest failed renewal was refused, or null when none is recorded or it was paid
 *  after. */
async function refusedAt(subscriptionId: string): Promise<string | null> {
  const db = createAdminClient();
  const { data, error } = await db
    .from("webhook_events")
    .select("external_event_id, received_at")
    .eq("source", "billing-alert")
    .eq("event_type", "renewal-failed")
    .contains("raw_payload", { lines: [subscriptionLine(subscriptionId)] })
    .order("received_at", { ascending: false })
    .limit(50);
  if (error) throw new Error(`the failed renewals were not read: ${error.message}`);
  // "renewal-failed:in_1:retry"
  const invoiceOf = (key: string | null) => key?.split(":")[1] ?? "";
  const invoice = invoiceOf(data?.[0]?.external_event_id ?? null);
  if (!invoice) return null;
  const { data: paid, error: paidError } = await db
    .from("webhook_events")
    .select("id")
    .eq("source", "billing-alert")
    .eq("external_event_id", `renewal-paid:${invoice}`)
    .maybeSingle();
  if (paidError) throw new Error(`a late renewal was not read: ${paidError.message}`);
  if (paid) return null;
  return data!.filter((r) => invoiceOf(r.external_event_id) === invoice).at(-1)!.received_at;
}

/** Null when the plan is not one of these, or nothing says when it stopped: it is then judged as it stands. */
export async function tutorPlanStoppedAt(sub: {
  id: string;
  status: string;
  createdAt?: string | null;
  trialEnd?: string | null;
}): Promise<string | null> {
  if (sub.status !== "paused" && sub.status !== "unpaid") return null;
  const [held, refused] = await Promise.all([
    sub.status === "paused" ? heldBy(sub.id) : null,
    refusedAt(sub.id),
  ]);
  return stoppedAtOf(sub, { held, refused });
}
