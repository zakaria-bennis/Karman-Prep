// A payout that was cut short: the server stopped after the tutor pressed Pay out and before the end was
// written down, so its sessions stay held and nobody was told. The hourly job looks for them
// (tutor-portal/zoom-hour.ts) and tells the founder, once each. It never sends, asks or frees anything: only he can
// see in Stripe how far the money came. Server only.
import "server-only";
import type { SupabaseClient } from "@supabase/supabase-js";
import { alertOnce } from "@/lib/billing/alerts";
import { readAll, readByIds } from "@/lib/db/read-all";
import { createAdminClient } from "@/lib/supabase/server";

/** A payout that is going well ends within a minute. */
const STUCK_MS = 30 * 60_000;

type Request = {
  id: string;
  total_amount: number | string;
  net_amount: number | string | null;
  tutor: {
    first_name: string | null;
    last_name: string | null;
    email: string | null;
    stripe_connect_account_id: string | null;
  } | null;
};
const REQUEST =
  "id, total_amount, net_amount, tutor:users!payout_requests_tutor_user_id_fkey (first_name, last_name, email, stripe_connect_account_id)";

/** How many there are now, told before or not. Never throws. */
export async function tellStuckPayouts(now = Date.now()): Promise<number> {
  try {
    const db = createAdminClient() as unknown as SupabaseClient;
    const before = new Date(now - STUCK_MS).toISOString();
    const requests = () =>
      db
        .from("payout_requests")
        .select(REQUEST)
        .eq("payment_method", "stripe")
        .lt("requested_at", before);
    const [open, held] = await Promise.all([
      readAll<Request>((a, b) =>
        requests().eq("status", "pending_approval").order("id").range(a, b).returns<Request[]>()
      ),
      // and any whose sessions were left held, whatever the request itself says
      readAll<{ payout_request_id: string }>((a, b) =>
        db
          .from("sessions")
          .select("payout_request_id")
          .eq("payout_status", "requested")
          .not("payout_request_id", "is", null)
          .order("id")
          .range(a, b)
      ),
    ]);
    const known = new Set(open.map((r) => r.id));
    const others = [...new Set(held.map((s) => s.payout_request_id))].filter(
      (id) => !known.has(id)
    );
    const rest = await readByIds(others, async (some) => {
      const { data, error } = await requests().in("id", some).returns<Request[]>();
      if (error) throw error;
      return data ?? [];
    });
    const stuck = [...open, ...rest];
    // the key the payout itself tells him with, so one he was told of then is not told again
    for (const r of stuck) await alertOnce(`payout-unclear:${r.id}`, "payout-unclear", words(r));
    return stuck.length;
  } catch (e) {
    console.error("[tutor-pay] the payouts cut short were not read", e);
    return 0;
  }
}

function words(r: Request) {
  const t = r.tutor;
  const tutor = [t?.first_name, t?.last_name].filter(Boolean).join(" ") || t?.email || "a tutor";
  const account = t?.stripe_connect_account_id ?? "their account";
  const net = `$${Number(r.net_amount ?? r.total_amount).toFixed(2)}`;
  return {
    subject: `CHECK STRIPE: a tutor payout of ${net} stopped halfway`,
    lines: [
      `Karman was paying ${tutor} ${net} and stopped before the end, so the money may or may not have gone out. Karman does not try again by itself.`,
      "The tutor sees the payout as on its way, and can't ask for its sessions again.",
      `Look first, before you pay anything. In Stripe, Connect: look for a transfer to ${account} with metadata request_id ${r.id}.`,
      "If there is no transfer, nothing moved: put the request's sessions back to pending and mark the request cancelled, so the tutor can ask again.",
      `If there is one, open ${account} and look in its payouts for ${net} with the same request_id. If it is there, it went out: don't pay it again. Mark the request and its sessions paid.`,
      `If there is a transfer and no payout, the money is in the tutor's Stripe balance: pay out ${net} from it, once. Then mark the request and its sessions paid.`,
    ],
  };
}
