/*
 * Server only. A run whose challenge multiplier could not be read when it finished keeps its coins
 * as unpaid in its result (coins.ts, bankRunCoins). The next portal load, or the next finished run,
 * banks them once under the run's own key at the multiplier of the day it finished, then clears them
 * (data audit review, 2026-12-05). Never throws.
 */
import "server-only";
import type { SupabaseClient } from "@supabase/supabase-js";
import { createAdminClient } from "@/lib/supabase/server";
import { updateRun } from "@/lib/assembler/run-store";
import type { RunResult } from "@/lib/assembler/run-types";
import { withMultiplier } from "@/lib/coins/earn";
import { multiplierOn } from "@/lib/coins/multiplier";
import { bankCoins, coinsBanked, multiplierFacts } from "./coins";

const db = () => createAdminClient() as unknown as SupabaseClient;

/** Banks every finished run's unpaid coins. The coins banked now. */
export async function payUnpaidRunCoins(clerkId: string): Promise<number> {
  try {
    const { data, error } = await db()
      .from("quiz_runs")
      .select("id, result")
      .eq("student_id", clerkId)
      .not("completed_at", "is", null)
      .not("result->play->coins->unpaid", "is", null)
      .limit(50);
    if (error) throw error;
    const runs = ((data ?? []) as { id: string; result: RunResult | null }[]).filter(
      (r) => r.result?.play?.coins?.unpaid
    );
    if (!runs.length) return 0;
    // still unreadable: they stay unpaid for the next try
    const facts = await multiplierFacts(clerkId);
    if (!facts) return 0;
    let paid = 0;
    for (const run of runs) {
      const result = run.result!;
      const play = result.play!;
      const { unpaid, ...coins } = play.coins;
      const key = `run:${run.id}`;
      const earned = withMultiplier(
        unpaid!.lines,
        multiplierOn(facts.days, unpaid!.day, facts.saved)
      );
      const banked = await bankCoins(clerkId, key, unpaid!.source, earned);
      // not banked now and not held (a failed write): kept for the next try. Held already (another
      // load banked it first) or nothing to pay: cleared.
      if (!banked && earned.total > 0 && !(await coinsBanked(clerkId, key))) continue;
      if (banked) paid += earned.total;
      const next = {
        ...coins,
        total: earned.total,
        lines: earned.lines,
        multiplier: earned.multiplier,
      };
      await updateRun(run.id, clerkId, { result: { ...result, play: { ...play, coins: next } } });
    }
    return paid;
  } catch (error) {
    console.error("[play] unpaid coins not banked", error instanceof Error ? error.message : error);
    return 0;
  }
}
