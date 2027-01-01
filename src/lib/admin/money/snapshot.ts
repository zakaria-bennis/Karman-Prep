// One revenue_snapshots row: MRR (renewing plans at monthly value), active subscribers and each
// plan's line. Taken by the "Save today" button on /admin/money and every night by the daily
// cron (api/cron/sync-sat-dates, the Worker's "0 6 * * *" trigger), so the MRR history fills in.
// Made-up accounts are left out (./made-up.ts).
import type { createAdminClient } from "@/lib/supabase/server";
import { readAll } from "@/lib/db/read-all";
import { readMadeUp } from "./made-up";
import { isOneTimePlan, planBreakdown, renewingMrr } from "./economics";

type Admin = ReturnType<typeof createAdminClient>;

export async function takeRevenueSnapshot(
  supabase: Admin
): Promise<{ ok: true; mrr: number } | { ok: false; error: string }> {
  const nowIso = new Date().toISOString();
  const since30d = new Date(Date.now() - 30 * 24 * 60 * 60 * 1000).toISOString();

  let isMadeUp: Awaited<ReturnType<typeof readMadeUp>>;
  try {
    isMadeUp = await readMadeUp(supabase);
  } catch (err) {
    console.error("[revenue-snapshot] the accounts could not be read:", err);
    return { ok: false, error: "The accounts could not be read." };
  }

  // Read in full, and nothing is saved when a read fails: a saved $0 stays in the history for good.
  let activeSubs: Array<{ user_id: string; plan_id: string; billing_term: string }>;
  let purchases: Array<{
    user_id: string;
    plan_id: string;
    created_at: string;
    expires_at: string | null;
  }>;
  try {
    [activeSubs, purchases] = await Promise.all([
      // Active renewing plans (Pro, Tutor affiliate) at monthly value. Free days are not paid for.
      readAll<(typeof activeSubs)[number]>((f, t) =>
        supabase
          .from("subscriptions")
          .select("id, user_id, plan_id, billing_term")
          .eq("status", "active")
          .order("id")
          .range(f, t)
      ),
      // One-time purchases (Cohort, Private 10, Private 20).
      readAll<(typeof purchases)[number]>((f, t) =>
        supabase
          .from("plan_grants")
          .select("id, user_id, plan_id, created_at, expires_at")
          .eq("source", "purchase")
          .is("revoked_at", null)
          .order("id")
          .range(f, t)
      ),
    ]);
  } catch (err) {
    console.error("[revenue-snapshot] the plans could not be read:", err);
    return { ok: false, error: "The plans could not be read." };
  }
  activeSubs = activeSubs.filter((s) => !isMadeUp(s.user_id));
  purchases = purchases.filter((g) => isOneTimePlan(g.plan_id) && !isMadeUp(g.user_id));
  const activeGrants = purchases.filter((g) => g.expires_at === null || g.expires_at > nowIso);
  const purchases30d = purchases.filter((g) => g.created_at >= since30d);

  const totalMrrCents = Math.round(renewingMrr(activeSubs) * 100);
  const byTier: Record<string, { students: number; revenue_cents: number }> = {};
  for (const row of planBreakdown(activeSubs, activeGrants, purchases30d)) {
    byTier[row.tier] = { students: row.studentCount, revenue_cents: row.revenue * 100 };
  }

  const { error } = await supabase.from("revenue_snapshots").insert({
    mrr_cents: totalMrrCents,
    active_students: activeSubs.length,
    by_tier: byTier,
  });
  if (error) {
    console.error("[revenue-snapshot] insert failed:", error);
    return { ok: false, error: error.message };
  }
  return { ok: true, mrr: Math.round(totalMrrCents / 100) };
}
