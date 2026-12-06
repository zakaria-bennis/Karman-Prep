/*
 * Server only. A run whose challenge multiplier (or Daily 10 streak) could not be read when it
 * finished keeps its coins as unpaid in its result (coins.ts, bankRunCoins). The student's next own
 * portal load, or their next finished run, banks them once under the run's own key at the
 * multiplier of the day it finished, then clears them (data audit review, 2026-12-05). Never throws.
 */
import "server-only";
import type { SupabaseClient } from "@supabase/supabase-js";
import { createAdminClient } from "@/lib/supabase/server";
import { dailyTenDaysRead } from "@/lib/assembler/run-store";
import type { RunResult } from "@/lib/assembler/run-types";
import { streakDays } from "@/lib/daily-ten/day";
import { streakLine, withMultiplier, type CoinActivity } from "@/lib/coins/earn";
import { multiplierOn } from "@/lib/coins/multiplier";
import type { PlayCoins } from "../types";
import { bankCoins, coinsBanked, multiplierFacts } from "./coins";
import { changeRunResult } from "./run-result";

const db = () => createAdminClient() as unknown as SupabaseClient;

/** How far back a finished run's unpaid coins are looked for. */
export const UNPAID_DAYS = 14;

type Row = { id: string; result: RunResult | null };
type Line = { label: string; coins: number };
type Unpaid = NonNullable<PlayCoins["unpaid"]>;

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
    // a Daily 10's streak, worked out for its own day; read once, only when one waits on it
    const days = runs.some((r) => r.result!.play!.coins.unpaid!.streakDay)
      ? await dailyTenDaysRead(clerkId)
      : null;
    let paid = 0;
    for (const run of runs) {
      // one run that fails (a lost race four times, a database error) never holds back the rest
      try {
        paid += await payRun(clerkId, run, facts, days);
      } catch (error) {
        console.error(
          "[play] unpaid run not cleared",
          run.id,
          error instanceof Error ? error.message : error
        );
      }
    }
    return paid;
  } catch (error) {
    console.error("[play] unpaid coins not banked", error instanceof Error ? error.message : error);
    return 0;
  }
}

/** Pays one unpaid run's parts and clears them. The coins banked now. Throws when the clear fails
 *  (its coins, if banked, stay banked: the next load finds the key held and clears it). */
async function payRun(
  clerkId: string,
  run: Row,
  facts: NonNullable<Awaited<ReturnType<typeof multiplierFacts>>>,
  days: readonly string[] | null
): Promise<number> {
  let paid = 0;
  const unpaid = run.result!.play!.coins.unpaid!;
  if (unpaid.streakDay && !days) return 0;
  const multiplier = multiplierOn(facts.days, unpaid.day, facts.saved);
  const done: Paid[] = [];
  for (const part of partsOf(run.id, unpaid, days)) {
    const earned = withMultiplier(part.lines, multiplier);
    const banked = earned.total > 0 && (await bankCoins(clerkId, part.key, part.source, earned));
    // not banked now and not held (a failed write): kept for the next try. Held already (another
    // load banked it first) or nothing to pay: cleared.
    if (!banked && earned.total > 0 && !(await coinsBanked(clerkId, part.key))) continue;
    if (banked) paid += earned.total;
    done.push({ part: part.part, earned });
  }
  if (done.length) await changeRunResult(run.id, clerkId, (r) => afterPaid(r, done));
  return paid;
}

type Part = "run" | "secondChance";
type Paid = { part: Part; earned: ReturnType<typeof withMultiplier> };

/** What an unpaid run still owes, each part under its own one-time key. */
function partsOf(runId: string, unpaid: Unpaid, days: readonly string[] | null) {
  const streak =
    unpaid.streakDay && days ? streakDays([...days, unpaid.streakDay], unpaid.streakDay) : 0;
  const parts: { part: Part; key: string; source: CoinActivity; lines: Line[] }[] = [
    {
      part: "run",
      key: `run:${runId}`,
      source: unpaid.source,
      lines: streak > 0 ? [...unpaid.lines, streakLine(streak)] : unpaid.lines,
    },
  ];
  if (unpaid.secondChance)
    parts.push({
      part: "secondChance",
      key: `run:${runId}:second-chance`,
      source: "skill-set",
      lines: unpaid.secondChance,
    });
  return parts;
}

/** The run's result with the paid parts cleared and their lines shown, applied to the result as it
 *  is now (run-result.ts), so whatever was saved since (a Second chance's rescued answer, its line,
 *  its own unpaid part) is kept. Null when there is nothing left to clear. */
export function afterPaid(result: RunResult, done: readonly Paid[]): RunResult | null {
  const play = result.play;
  if (!play?.coins.unpaid) return null;
  const { unpaid, ...coins } = play.coins;
  let left: Unpaid = { ...unpaid };
  let next = { ...coins };
  let changed = false;
  for (const { part, earned } of done) {
    if (part === "run" && (left.lines.length || left.streakDay)) {
      const { streakDay: _streak, ...rest } = left;
      left = { ...rest, lines: [] };
      next = {
        ...next,
        total: next.total + earned.total,
        lines: [...earned.lines, ...next.lines],
        multiplier: earned.multiplier,
      };
      changed = true;
    }
    if (part === "secondChance" && left.secondChance) {
      const { secondChance: _paid, ...rest } = left;
      left = rest;
      next = {
        ...next,
        total: next.total + earned.total,
        lines: [...next.lines, { label: "Second chance level up", coins: earned.total }],
      };
      changed = true;
    }
  }
  if (!changed) return null;
  const owed = left.lines.length > 0 || !!left.secondChance || !!left.streakDay;
  return { ...result, play: { ...play, coins: owed ? { ...next, unpaid: left } : next } };
}
