// The payouts a Karman tutor has asked for, newest first (payout-actions.ts makes them). Server only.
import "server-only";
import type { SupabaseClient } from "@supabase/supabase-js";
import type { Payout } from "./pay";

interface Row {
  id: string;
  status: string;
  total_amount: number | string;
  net_amount: number | string | null;
  session_ids: string[] | null;
  booking_ids: string[] | null;
  requested_at: string;
  paid_at: string | null;
}

/** Null when they can't be read. One taken back before any money moved is left out. */
export async function payoutsOf(db: SupabaseClient, tutorUserId: string): Promise<Payout[] | null> {
  const { data, error } = await db
    .from("payout_requests")
    .select("id, status, total_amount, net_amount, session_ids, booking_ids, requested_at, paid_at")
    .eq("tutor_user_id", tutorUserId)
    .neq("status", "cancelled")
    .order("requested_at", { ascending: false })
    .limit(500);
  if (error) {
    console.error("[tutor] the payouts could not be read:", error.message);
    return null;
  }
  return ((data ?? []) as Row[]).map((r) => ({
    id: r.id,
    at: r.paid_at ?? r.requested_at,
    // what reached them, after any fee
    amount: Number(r.net_amount ?? r.total_amount),
    sessions: (r.session_ids?.length || r.booking_ids?.length) ?? 0,
    state: r.status === "paid" ? "paid" : r.status === "failed" ? "failed" : "sending",
  }));
}
