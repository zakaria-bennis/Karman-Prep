/*
 * Server only. A run whose challenge multiplier could not be read when it finished keeps its coins
 * as unpaid in its result (coins.ts, bankRunCoins). The student's next own portal load, or their
 * next finished run, banks them once under the run's own key at the multiplier of the day it
 * finished, then clears them (data audit review, 2026-12-05). Never throws.
 */
import "server-only";
import type { SupabaseClient } from "@supabase/supabase-js";
import { createAdminClient } from "@/lib/supabase/server";
import { updateRun } from "@/lib/assembler/run-store";
import type { RunResult } from "@/lib/assembler/run-types";
import { withMultiplier } from "@/lib/coins/earn";
import { multiplierOn } from "@/lib/coins/multiplier";
import type { PlayCoins } from "../types";
import { bankCoins, coinsBanked, multiplierFacts } from "./coins";

const db = () => createAdminClient() as unknown as SupabaseClient;

/** How far back a finished run's unpaid coins are looked for. */
export const UNPAID_DAYS = 14;

type Row = { id: string; result: RunResult | null };

/** A finished run's multiplier: the one it banked at, or, its coins still unpaid, its day's (null
 *  when that cannot be read yet). A Second chance pays at it. */
export async function runMultiplier(clerkId: string, coins: PlayCoins): Promise<number | null> {
  if (!coins.unpaid) return coins.multiplier;
  const facts = await multiplierFacts(clerkId);
  return facts && multiplierOn(facts.days, coins.unpaid.day, facts.saved);
}

/** Banks every recent finished run's unpaid coins. The coins banked now. */
export async function payUnpaidRunCoins(clerkId: string, now = new Date()): Promise<number> {
  try {
    const since = new Date(now.getTime() - UNPAID_DAYS * 86_400_000).toISOString();
    const { data, error } = await db()
      .from("quiz_runs")
      .select("id, result")
      .eq("student_id", clerkId)
      .gte("completed_at", since)
      .not("result->play->coins->unpaid", "is", null)
      .limit(50);
    if (error) throw error;
    const runs = ((data ?? []) as Row[]).filter((r) => r.result?.play?.coins?.unpaid);
    if (!runs.length) return 0;
    // still unreadable: they stay unpaid for the next try
    const facts = await multiplierFacts(clerkId);
    if (!facts) return 0;
    let paid = 0;
    for (const run of runs) {
      const unpaid = run.result!.play!.coins.unpaid!;
      const key = `run:${run.id}`;
      const earned = withMultiplier(
        unpaid.lines,
        multiplierOn(facts.days, unpaid.day, facts.saved)
      );
      const banked = await bankCoins(clerkId, key, unpaid.source, earned);
      // not banked now and not held (a failed write): kept for the next try. Held already (another
      // load banked it first) or nothing to pay: cleared.
      if (!banked && earned.total > 0 && !(await coinsBanked(clerkId, key))) continue;
      if (banked) paid += earned.total;
      await clearUnpaid(run.id, clerkId, earned);
    }
    return paid;
  } catch (error) {
    console.error("[play] unpaid coins not banked", error instanceof Error ? error.message : error);
    return 0;
  }
}

/** Writes the paid lines into the run's result, read again just before, so a Second chance saved
 *  since (its rescued answer, its own level-up line) is kept. */
async function clearUnpaid(
  runId: string,
  clerkId: string,
  earned: ReturnType<typeof withMultiplier>
) {
  const { data, error } = await db()
    .from("quiz_runs")
    .select("id, result")
    .eq("id", runId)
    .eq("student_id", clerkId)
    .maybeSingle();
  if (error) throw error;
  const result = (data as Row | null)?.result;
  const play = result?.play;
  if (!result || !play?.coins.unpaid) return;
  const { unpaid: _paid, ...coins } = play.coins;
  const next = {
    ...coins,
    total: coins.total + earned.total,
    lines: [...earned.lines, ...coins.lines],
    multiplier: earned.multiplier,
  };
  await updateRun(runId, clerkId, { result: { ...result, play: { ...play, coins: next } } });
}
