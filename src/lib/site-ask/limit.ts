import "server-only";
/*
 * The spending cap on the home page's question bar: so many questions a visitor may ask a minute, an
 * hour and a day, and the whole site a day (model.ts). A visitor is a one-way hash of their address and the day, so no
 * address is stored. When the count cannot be read, the question is refused: an open bar with no cap
 * could run up the bill.
 */
import type { SupabaseClient } from "@supabase/supabase-js";
import { createAdminClient } from "@/lib/supabase/server";
import { SITE_PER_DAY, visitorOverLimit } from "./model";

export async function visitorKey(address: string, now = new Date()): Promise<string> {
  const salt = process.env.SITE_ASK_SALT || "karman-site-ask";
  const bytes = new TextEncoder().encode(`${salt}:${now.toISOString().slice(0, 10)}:${address}`);
  const digest = await crypto.subtle.digest("SHA-256", bytes);
  return Array.from(new Uint8Array(digest), (b) => b.toString(16).padStart(2, "0")).join("");
}

export type Allowance = "ok" | "busy" | "error";

/** Counts this question against the cap: "ok" when it may be answered. */
export async function takeQuestion(visitor: string, now = new Date()): Promise<Allowance> {
  const db = createAdminClient() as unknown as SupabaseClient;
  const dayAgo = new Date(now.getTime() - 24 * 60 * 60 * 1000).toISOString();
  const [mine, all] = await Promise.all([
    db
      .from("site_ask_log")
      .select("created_at")
      .eq("visitor", visitor)
      .gte("created_at", dayAgo)
      .order("created_at", { ascending: false })
      .limit(50),
    db.from("site_ask_log").select("id", { count: "exact", head: true }).gte("created_at", dayAgo),
  ]);
  if (mine.error || all.error) {
    console.error("[site-ask] count failed:", mine.error?.message ?? all.error?.message);
    return "error";
  }
  const times = (mine.data ?? []).map((row: { created_at: string }) => Date.parse(row.created_at));
  if (visitorOverLimit(times, now.getTime()) || (all.count ?? 0) >= SITE_PER_DAY) return "busy";
  const { error } = await db.from("site_ask_log").insert({ visitor });
  if (error) {
    console.error("[site-ask] log failed:", error.message);
    return "error";
  }
  return "ok";
}
