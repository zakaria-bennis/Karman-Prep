// The payouts a Karman tutor has asked for, newest first (payout-actions.ts makes them). Server only.
import "server-only";
import type { SupabaseClient } from "@supabase/supabase-js";
import type { Payout } from "./pay";

interface Row {
  id: string;
  /** "failed" says only that Stripe did not finish: the money may be on its way all the same (payout-actions.ts). */
  status: string;
  total_amount: number | string;
  net_amount: number | string | null;
  session_ids: string[] | null;
  booking_ids: string[] | null;
  requested_at: string;
  paid_at: string | null;
  /** The money reached the tutor's own Stripe balance. */
  stripe_transfer_id: string | null;
  notes: string | null;
}

interface Claimed {
  id: string;
  payout_status: string | null;
  payout_request_id: string | null;
}

/** Where a failed request stands, by its sessions, as Pay shows them too: it did not go through only once every one of
 *  them can be asked for again. One whose money is in Stripe and not in the bank has stopped there, until it is put
 *  right by hand; unless Stripe never said whether it left for the bank ("payout_unclear", payout-actions.ts): then
 *  it may well be on its way. */
function stateOf(r: Row, sessions: ReadonlyMap<string, Claimed>): Payout["state"] {
  if (r.status !== "failed") return r.status === "paid" ? "paid" : "sending";
  const mine = (r.session_ids ?? []).map((id) => sessions.get(id));
  if (!mine.length || mine.some((s) => !s)) return "sending";
  if (mine.every((s) => s!.payout_status === "paid" && s!.payout_request_id === r.id))
    return "paid";
  const free = (s: Claimed) => s.payout_status === "pending" || s.payout_request_id !== r.id;
  if (mine.every((s) => free(s!))) return "failed";
  return r.stripe_transfer_id && !r.notes?.startsWith("payout_unclear") ? "stopped" : "sending";
}

/** Null when they can't be read. One taken back before any money moved is left out. */
export async function payoutsOf(db: SupabaseClient, tutorUserId: string): Promise<Payout[] | null> {
  const { data, error } = await db
    .from("payout_requests")
    .select(
      "id, status, total_amount, net_amount, session_ids, booking_ids, requested_at, paid_at, stripe_transfer_id, notes"
    )
    .eq("tutor_user_id", tutorUserId)
    .neq("status", "cancelled")
    .order("requested_at", { ascending: false })
    .limit(500);
  if (error) {
    console.error("[tutor] the payouts could not be read:", error.message);
    return null;
  }
  const all = (data ?? []) as Row[];
  const unsure = [
    ...new Set(all.flatMap((r) => (r.status === "failed" ? (r.session_ids ?? []) : []))),
  ];
  const sessions = new Map<string, Claimed>();
  for (let i = 0; i < unsure.length; i += 150) {
    const read = await db
      .from("sessions")
      .select("id, payout_status, payout_request_id")
      .in("id", unsure.slice(i, i + 150));
    if (read.error) {
      console.error("[tutor] a payout's sessions could not be read:", read.error.message);
      return null;
    }
    for (const s of (read.data ?? []) as Claimed[]) sessions.set(s.id, s);
  }
  return all.map((r) => ({
    id: r.id,
    at: (r.status === "paid" && r.paid_at) || r.requested_at,
    // what reached them, after any fee
    amount: Number(r.net_amount ?? r.total_amount),
    sessions: (r.session_ids?.length || r.booking_ids?.length) ?? 0,
    state: stateOf(r, sessions),
  }));
}
