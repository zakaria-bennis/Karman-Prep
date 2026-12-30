import "server-only";
/*
 * The spending cap on the home page's question bar: so many questions a visitor may ask a minute, an
 * hour and a day, and the whole site a day (model.ts). A visitor is a keyed one-way hash of their address
 * (an IPv6 address by its /64 network) and the day, so no address is stored. When the count cannot be
 * read, the question is refused: an open bar with no cap could run up the bill.
 *
 * The question is written down before it is counted, so a burst of questions sent at the same moment
 * cannot all slip under the cap: each one sees the others. A refused question is taken off again, so one
 * visitor hammering the bar fills only their own allowance, never the whole site's. Rows older than two
 * days are deleted by the daily job (dropOldQuestions, /api/cron/sync-sat-dates).
 */
import type { SupabaseClient } from "@supabase/supabase-js";
import { createAdminClient } from "@/lib/supabase/server";
import { networkOf } from "@/lib/security/network";
import { SITE_PER_DAY, visitorOverLimit } from "./model";

/** On a developer's own computer with no CRON_SECRET: a key made up once per run, never written down. */
let devKey: string | null = null;

/** The key the visitor hash is made with. It comes from the Worker's own CRON_SECRET with a label of its
 *  own, so there is no new setting to add and no key in the code. Null on the live site when the secret
 *  is missing: the bar then refuses rather than hash with a key anyone could read. */
export function visitorSecret(env: NodeJS.ProcessEnv = process.env): string | null {
  const cron = env.CRON_SECRET;
  if (cron) return `karman-site-ask-visitor:${cron}`;
  if (env.NODE_ENV === "production") return null;
  devKey ??= Array.from(crypto.getRandomValues(new Uint8Array(32)), (b) =>
    b.toString(16).padStart(2, "0")
  ).join("");
  return devKey;
}

export async function visitorKey(
  address: string,
  secret: string,
  now = new Date()
): Promise<string> {
  const enc = new TextEncoder();
  const key = await crypto.subtle.importKey(
    "raw",
    enc.encode(secret),
    { name: "HMAC", hash: "SHA-256" },
    false,
    ["sign"]
  );
  const day = now.toISOString().slice(0, 10);
  const mac = await crypto.subtle.sign("HMAC", key, enc.encode(`${day}:${networkOf(address)}`));
  return Array.from(new Uint8Array(mac), (b) => b.toString(16).padStart(2, "0")).join("");
}

/** Deletes questions older than two days: the cap reads one day back, so nothing older is needed. */
export async function dropOldQuestions(db: SupabaseClient, now = new Date()): Promise<void> {
  const twoDaysAgo = new Date(now.getTime() - 2 * 24 * 60 * 60 * 1000).toISOString();
  const { error } = await db.from("site_ask_log").delete().lt("created_at", twoDaysAgo);
  if (error) throw new Error(error.message);
}

export type Allowance = "ok" | "busy" | "error";

/** Counts this question against the cap: "ok" when it may be answered. It never throws. */
export async function takeQuestion(visitor: string, now = new Date()): Promise<Allowance> {
  try {
    const db = createAdminClient() as unknown as SupabaseClient;
    const added = await db.from("site_ask_log").insert({ visitor }).select("id").single();
    if (added.error || !added.data) {
      console.error("[site-ask] log failed:", added.error?.message);
      return "error";
    }
    const id = (added.data as { id: number }).id;
    const dayAgo = new Date(now.getTime() - 24 * 60 * 60 * 1000).toISOString();
    const [mine, all] = await Promise.all([
      db
        .from("site_ask_log")
        .select("id, created_at")
        .eq("visitor", visitor)
        .gte("created_at", dayAgo)
        .order("created_at", { ascending: false })
        .limit(50),
      db
        .from("site_ask_log")
        .select("id", { count: "exact", head: true })
        .gte("created_at", dayAgo),
    ]);
    if (mine.error || all.error) {
      console.error("[site-ask] count failed:", mine.error?.message ?? all.error?.message);
      await db.from("site_ask_log").delete().eq("id", id);
      return "error";
    }
    /* the visitor's other questions (this one is among the rows), and the site's, this one included */
    const times = (mine.data ?? [])
      .filter((row: { id: number }) => row.id !== id)
      .map((row: { created_at: string }) => Date.parse(row.created_at));
    if (visitorOverLimit(times, now.getTime()) || (all.count ?? 0) > SITE_PER_DAY) {
      await db.from("site_ask_log").delete().eq("id", id);
      return "busy";
    }
    return "ok";
  } catch (error) {
    console.error("[site-ask] cap check failed:", error instanceof Error ? error.message : error);
    return "error";
  }
}
