// ============================================================
// Server only. Server side of the analytics: writing rows, the funnel steps only the server sees
// (onboarding done, test started, checkout started, trial started, paid), and the 13-month clean-up.
// Every call here is best effort: a failed analytics write never breaks the page or payment
// that caused it, so errors are logged and swallowed.
// ============================================================

import type { SupabaseClient } from "@supabase/supabase-js";
import { createAdminClient } from "@/lib/supabase/server";
import { cookies, headers } from "next/headers";
import { CONSENT_COOKIE } from "@/lib/consent/server";
import { refused } from "./consent";
import type { AnalyticsRow, Count } from "./ingest";
import type { ServerEventName } from "./events";
import { ANALYTICS_RETENTION_MONTHS } from "./shared";

export const ANALYTICS_TABLE = "analytics_events";

/** The service-role client without generated types (the table is newer than src/types). Server only. */
function db(): SupabaseClient {
  return createAdminClient() as unknown as SupabaseClient;
}

/**
 * A test copy (`next dev`) usually reads the live database, and its page pictures are not visits: on
 * 2026-12-24 and 25 they wrote 227,000 rows and helped to use up the database's daily disk allowance.
 */
const isTestCopy = () => process.env.NODE_ENV === "development";

/** Writes the rows and adds to the day's totals in one call (analytics_record). The database leaves out
 *  a student who holds a school seat: only their practice is kept. */
export async function record(
  userId: string | null,
  rows: AnalyticsRow[],
  counts: Count[] = []
): Promise<boolean> {
  if ((!rows.length && !counts.length) || isTestCopy()) return true;
  try {
    const { error } = await db().rpc("analytics_record", {
      p_user: userId,
      p_rows: rows,
      p_counts: counts,
    });
    if (error) {
      console.warn("[analytics] record failed:", error.message);
      return false;
    }
    return true;
  } catch (err) {
    console.warn("[analytics] record threw:", err instanceof Error ? err.message : err);
    return false;
  }
}

/** Whether the person behind this request said no. Stripe's own calls carry no answer, and a payment is
 *  a fact of the account. When the request cannot be read, nothing is recorded. */
async function saidNo(): Promise<boolean> {
  try {
    const [c, h] = await Promise.all([cookies(), headers()]);
    return refused({
      cookie: c.get(CONSENT_COOKIE)?.value,
      dnt: h.get("dnt"),
      gpc: h.get("sec-gpc"),
    });
  } catch {
    return true;
  }
}

/** Short, non-personal facts about a server event (plan id, test kind). */
type ServerProps = Record<string, string | number | boolean | null | undefined>;

/** Records a step the server saw happen for a signed-in user (Clerk id), unless they said no. */
export async function trackServer(
  name: ServerEventName,
  userId: string | null | undefined,
  props: ServerProps = {}
): Promise<void> {
  if (!userId || isTestCopy() || (await saidNo())) return;
  const clean: Record<string, string | number | boolean> = {};
  for (const [k, v] of Object.entries(props)) {
    if (v === null || v === undefined) continue;
    if (typeof v === "string" && !/^[\w.:-]{1,40}$/.test(v)) continue;
    clean[k] = v;
  }
  await record(userId, [
    {
      occurred_at: new Date().toISOString(),
      user_id: userId,
      anonymous_id: null,
      session_id: null,
      surface: "server",
      path: null,
      name,
      props: clean,
    },
  ]);
}

/** The oldest moment a raw event may be from. A month without this day counts from its last day: 13 months
 *  before March 31 is the end of February, never a day in March. */
export function retentionCutoff(now = new Date()): Date {
  const d = new Date(now);
  const day = d.getUTCDate();
  d.setUTCMonth(d.getUTCMonth() - ANALYTICS_RETENTION_MONTHS);
  if (d.getUTCDate() !== day) d.setUTCDate(0);
  return d;
}

let lastPrune = 0;

/** Deletes events older than the retention window, at most once an hour per server instance. */
export async function pruneOldEvents(now = Date.now()): Promise<void> {
  if (isTestCopy() || now - lastPrune < 3_600_000) return;
  lastPrune = now;
  try {
    const { error } = await db()
      .from(ANALYTICS_TABLE)
      .delete()
      .lt("occurred_at", retentionCutoff(new Date(now)).toISOString());
    if (error) console.warn("[analytics] prune failed:", error.message);
  } catch (err) {
    console.warn("[analytics] prune threw:", err instanceof Error ? err.message : err);
  }
}
