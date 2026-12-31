import "server-only";
/* What became of a student's Pro plan when a package was paid (package-rules.ts), written once a checkout and student. */
import { createAdminClient } from "@/lib/supabase/server";

/** The record that a checkout's cancel has run (webhook_events, unique per source and key). */
const DONE_SOURCE = "package-plan-end";
/** The record that a checkout's package kept Pro because it gave no access yet. */
const KEPT_SOURCE = "package-plan-kept";

const db = () => createAdminClient();

/** One payment can be for several students (src/lib/private-orders), so what became of each one's plan is kept, and
 *  told, under the checkout and the student. */
export const keyOf = (checkoutId: string, studentClerkId: string) =>
  `${checkoutId}:${studentClerkId}`;
/** The keys a record is found under: records from before 2026-12-31 name the checkout alone, and each of those
 *  checkouts was for one student. */
const keysOf = (checkoutId: string, studentClerkId: string) => [
  keyOf(checkoutId, studentClerkId),
  checkoutId,
];

/** Whether this checkout's cancel already ran for this student. */
export async function alreadyRan(checkoutId: string, studentClerkId: string): Promise<boolean> {
  const { data, error } = await db()
    .from("webhook_events")
    .select("id")
    .eq("source", DONE_SOURCE)
    .in("external_event_id", keysOf(checkoutId, studentClerkId))
    .limit(1);
  if (error) throw new Error(`the cancel record could not be read: ${error.message}`);
  return (data ?? []).length > 0;
}

export async function markRan(checkoutId: string, studentClerkId: string, ended: string[]) {
  await record(DONE_SOURCE, keyOf(checkoutId, studentClerkId), "plan-ended", { ended });
}

/** Remembers that this checkout's package kept this student's Pro. */
export const markKept = (
  checkoutId: string,
  studentClerkId: string,
  payload: Record<string, string | string[]>
) => record(KEPT_SOURCE, keyOf(checkoutId, studentClerkId), "plan-kept", payload);

/** What was written when this checkout's package kept this student's Pro (endReplacedPlans, "Pro kept"); null when it
 *  did not. `agreed`: PaidPackage.agreed, for hours from an order. */
export async function keptAs(
  checkoutId: string,
  studentClerkId: string
): Promise<{ agreed?: string } | null> {
  const { data, error } = await db()
    .from("webhook_events")
    .select("id, raw_payload")
    .eq("source", KEPT_SOURCE)
    .in("external_event_id", keysOf(checkoutId, studentClerkId))
    .limit(1);
  if (error) throw new Error(`the kept record could not be read: ${error.message}`);
  const [row] = (data ?? []) as { raw_payload?: unknown }[];
  return row ? ((row.raw_payload ?? {}) as { agreed?: string }) : null;
}

async function record(
  source: string,
  key: string,
  kind: string,
  payload: Record<string, string | string[]>
) {
  const { error } = await db().from("webhook_events").insert({
    source,
    external_event_id: key,
    event_type: kind,
    raw_payload: payload,
    processed: true,
    processed_at: new Date().toISOString(),
  });
  // a second writer (the page and the webhook at once) is fine
  if (error && error.code !== "23505")
    throw new Error(`could not record ${kind}: ${error.message}`);
}
