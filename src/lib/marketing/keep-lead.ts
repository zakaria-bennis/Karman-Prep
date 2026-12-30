import "server-only";
/*
 * A request sent on one of the site's forms, kept in marketing_leads: one row for each email address and
 * form, with the newest request on top and the ones before it kept inside, under `earlier`.
 */
import type { SupabaseClient } from "@supabase/supabase-js";

export type EarlierRequest = {
  at: string;
  name: string | null;
  details: Record<string, unknown>;
};

/** Requests kept under one row. Past it the first and the newest ones stay. */
export const EARLIER_KEPT = 20;

/** The requests a row held before its newest one, oldest first. */
export function earlierOf(details: unknown): EarlierRequest[] {
  const kept = (details as { earlier?: unknown } | null)?.earlier;
  return Array.isArray(kept) ? (kept as EarlierRequest[]) : [];
}

const same = (a: Record<string, unknown>, b: Record<string, unknown>) =>
  [...new Set([...Object.keys(a), ...Object.keys(b)])].every((k) => a[k] === b[k]);

/** Throws when it could not be kept. */
export async function keepLead(
  db: SupabaseClient,
  lead: { email: string; source: string; name: string | null; details: Record<string, string> },
  now: Date = new Date()
): Promise<void> {
  const found = await db
    .from("marketing_leads")
    .select("name, details, updated_at")
    .eq("email", lead.email)
    .eq("source", lead.source)
    .maybeSingle();
  if (found.error) throw new Error(found.error.message);
  const old = found.data as {
    name: string | null;
    details: Record<string, unknown> | null;
    updated_at: string;
  } | null;
  let earlier = earlierOf(old?.details);
  if (old) {
    const { earlier: _, ...was } = old.details ?? {};
    // the same form pressed twice is one request
    if (old.name !== lead.name || !same(was, lead.details))
      earlier = [...earlier, { at: old.updated_at, name: old.name, details: was }];
    if (earlier.length > EARLIER_KEPT) earlier = [earlier[0], ...earlier.slice(1 - EARLIER_KEPT)];
  }
  const { error } = await db.from("marketing_leads").upsert(
    {
      ...lead,
      details: earlier.length ? { ...lead.details, earlier } : lead.details,
      updated_at: now.toISOString(),
    },
    { onConflict: "email,source" }
  );
  if (error) throw new Error(error.message);
}
