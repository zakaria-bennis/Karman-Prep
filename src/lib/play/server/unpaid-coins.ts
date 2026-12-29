/*
 * Server only. A run whose challenge multiplier (or Daily 10 streak, or repeated questions) could not
 * be read when it finished keeps its coins as unpaid in its result (coins.ts, runCoinsOf). The student's next own
 * portal load, or their next finished run, banks them once under the run's own key at the
 * multiplier of the day it finished, then clears them (data audit review, 2026-12-05). The same
 * load finishes any paid Second chance whose result was never written (second-chance.ts). Never
 * throws.
 */
import "server-only";
import type { SupabaseClient } from "@supabase/supabase-js";
import { createAdminClient } from "@/lib/supabase/server";
import type { RunResult } from "@/lib/assembler/run-types";
import { keptDaysRead } from "@/lib/student/kept-days";
import { streaks } from "@/lib/student/streak";
import { rightLine, streakLine, withMultiplier, type CoinActivity } from "@/lib/coins/earn";
import { multiplierOn } from "@/lib/coins/multiplier";
import type { PlayCoins } from "../types";
import { answeredBefore } from "./answered-before";
import { bankCoins, coinsBanked, multiplierFacts } from "./coins";
import { changeRunResult } from "./run-result";
import { finishPaidRescues } from "./second-chance";

const db = () => createAdminClient() as unknown as SupabaseClient;

/** How far back a finished run's unpaid coins are looked for. */
export const UNPAID_DAYS = 14;

type Row = { id: string; completed_at: string; result: RunResult | null };
type Line = { label: string; coins: number };
type Unpaid = NonNullable<PlayCoins["unpaid"]>;

/** Whether any of these runs has unpaid coins or an unfinished Second chance to settle: the same
 *  conditions `settle` and finishPaidRescues read by, for a caller holding the student's runs. */
export function owesCoins(
  runs: readonly {
    completed_at: string | null;
    unpaid: unknown;
    rescued: string | null;
    rescue_counted: string | null;
    skill: string | null;
    moved: unknown;
  }[],
  nowMs: number
): boolean {
  const since = nowMs - UNPAID_DAYS * 86_400_000;
  return runs.some(
    (r) =>
      r.completed_at !== null &&
      Date.parse(r.completed_at) >= since &&
      (!!r.unpaid || (!!r.rescued && !!r.skill && !r.rescue_counted && !!r.moved))
  );
}

/** Banks every recent finished run's unpaid coins. The coins banked now. */
export async function payUnpaidRunCoins(clerkId: string, now = new Date()): Promise<number> {
  return (await settle(clerkId, now)).paid;
}

/** Settles earlier runs (their unpaid coins, their paid Second chances) for a finishing run.
 *  True when that banked coins or put a Second chance in, so the finish reads its levels and the
 *  wallet again (plan-play.ts). Never throws. */
export async function settleEarlierRuns(clerkId: string): Promise<boolean> {
  const { paid, rescued } = await settle(clerkId, new Date());
  return paid > 0 || rescued > 0;
}

async function settle(clerkId: string, now: Date): Promise<{ paid: number; rescued: number }> {
  let rescued = 0;
  try {
    const since = new Date(now.getTime() - UNPAID_DAYS * 86_400_000).toISOString();
    // a paid Second chance whose result was never written is finished at the same time: its kept
    // coins, if any, are paid on the next load
    const [{ data, error }, applied] = await Promise.all([
      db()
        .from("quiz_runs")
        .select("id, completed_at, result")
        .eq("student_id", clerkId)
        .gte("completed_at", since)
        .not("result->play->coins->unpaid", "is", null)
        .limit(50),
      finishPaidRescues(clerkId, since),
    ]);
    rescued = applied;
    if (error) throw error;
    const runs = ((data ?? []) as Row[]).filter((r) => r.result?.play?.coins?.unpaid);
    if (!runs.length) return { paid: 0, rescued };
    // still unreadable: they stay unpaid for the next try
    const facts = await multiplierFacts(clerkId);
    if (!facts) return { paid: 0, rescued };
    // a Daily 10's streak, worked out for its own day; read once, only when one waits on it
    const days = runs.some((r) => r.result!.play!.coins.unpaid!.streakDay)
      ? await keptDaysRead(clerkId)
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
    return { paid, rescued };
  } catch (error) {
    console.error("[play] unpaid coins not banked", error instanceof Error ? error.message : error);
    return { paid: 0, rescued };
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
  // the repeats as they stood when the run finished; still unreadable: the next try
  const before = unpaid.right?.length
    ? await answeredBefore(
        clerkId,
        run.id,
        unpaid.right.map((r) => r.questionId),
        run.result!.play!.mode === "review",
        run.completed_at
      )
    : new Map<string, number>();
  if (!before) return 0;
  const right = rightLine(unpaid.right ?? [], before);
  const multiplier = multiplierOn(facts.days, unpaid.day, facts.saved);
  const done: Paid[] = [];
  for (const part of partsOf(run.id, unpaid, days, right)) {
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
function partsOf(
  runId: string,
  unpaid: Unpaid,
  days: readonly string[] | null,
  right: Line | null
) {
  const streak =
    unpaid.streakDay && days ? streaks([...days, unpaid.streakDay], unpaid.streakDay).current : 0;
  const lines = right ? [right, ...unpaid.lines] : unpaid.lines;
  const parts: { part: Part; key: string; source: CoinActivity; lines: Line[] }[] = [
    {
      part: "run",
      key: `run:${runId}`,
      source: unpaid.source,
      lines: streak > 0 ? [...lines, streakLine(streak)] : lines,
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
    if (part === "run" && (left.lines.length || left.streakDay || left.right)) {
      const { streakDay: _streak, right: _right, ...rest } = left;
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
  const owed = left.lines.length > 0 || !!left.secondChance || !!left.streakDay || !!left.right;
  return { ...result, play: { ...play, coins: owed ? { ...next, unpaid: left } : next } };
}
