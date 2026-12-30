/*
 * Server only. A Second chance (founder, 2026-11-16): after a miss in a skill set, the student spends
 * one they bought on Rewards and the miss counts as right for the level. One a set.
 *
 * The pass is spent and the question marked on the run's form (`form.play.rescued`) in one step in
 * the database (portal_spend_second_chance, migration 20261205120000), so `rescued` on the form
 * always means paid. If the set already finished, its level is worked out again and a level up pays
 * coins under its own one-time key (`run:<id>:second-chance`), now or, when they cannot be banked
 * yet, later with the run's unpaid coins (unpaid-coins.ts). The result is changed by a guarded write
 * (run-result.ts) and marks the question as `result.play.rescued` once its level and coins are in.
 * A paid Second chance whose result was never written (the server stopped between the two) is
 * finished by a retry on the same question, at no cost, or by the student's next own portal load
 * (finishPaidRescues, run from payUnpaidRunCoins).
 */
import "server-only";
import type { SupabaseClient } from "@supabase/supabase-js";
import { createAdminClient } from "@/lib/supabase/server";
import { getOwnedRun, loadResponses } from "@/lib/assembler/run-store";
import type { RunRecord, RunResponse, RunResult, RunView } from "@/lib/assembler/run-types";
import { buildView } from "@/lib/assembler/run-view";
import { coinsFor, withMultiplier } from "@/lib/coins/earn";
import { currentSkillId } from "@/lib/skills/ids72";
import { challengeDayKey } from "@/lib/daily-challenge/selection";
import { SET_SIZE, setAnswersOf, setMove } from "../mastery";
import type { Level72 } from "../types";
import { bankCoins, coinsBanked, runMultiplier } from "./coins";
import { loadLevels72, saveLevels72 } from "./levels72";
import { changeRunResult } from "./run-result";

const db = () => createAdminClient() as unknown as SupabaseClient;

type Line = { label: string; coins: number };
/** A level up's coins: held in the wallet now, or kept to be banked later at `day`'s multiplier. */
export type ChanceCoins = { held: number } | { kept: Line[]; day: string } | null;

/** What portal_spend_second_chance did. */
type Spend = "spent" | "already" | "other" | "none" | "missing";

export async function spendSecondChance(
  clerkId: string,
  runId: string,
  questionId: string
): Promise<RunView> {
  const run = await getOwnedRun(runId, clerkId);
  const play = run?.form.play;
  // a class's Domain quiz is on many skills: there is no one level to buy back
  if (
    !run ||
    play?.mode !== "set" ||
    !play.skillId ||
    (play.rescued && play.rescued !== questionId)
  )
    throw new Error("No second chance here");
  // a shorter set moves no level, so there is nothing for one to buy back
  if (!play.rescued && (run.form.adaptive?.size ?? SET_SIZE) < SET_SIZE)
    throw new Error("No second chance here");
  const responses = await loadResponses(run.id);
  if (!responses.some((r) => r.questionId === questionId && !r.isCorrect))
    throw new Error("No second chance here");
  // paid and marked in one step: a double tap or a retry finds it marked and spends nothing
  const { data, error } = await db().rpc("portal_spend_second_chance", {
    p_student: clerkId,
    p_run: run.id,
    p_question: questionId,
  });
  if (error) throw new Error("Second chance not saved");
  const spend = data as Spend;
  if (spend === "none") throw new Error("No second chances left");
  if (spend !== "spent" && spend !== "already") throw new Error("No second chance here");
  // read again: the form holds `rescued` now, and the set may have finished meanwhile
  const now = (await getOwnedRun(run.id, clerkId)) ?? run;
  // a set not finished yet: the miss is put right, and the finish counts it (play-runs.ts)
  if (!finishedSet(now)) return buildView(now, responses);
  const saved = await applyRescue(now, responses, questionId);
  return buildView(saved ? { ...now, result: saved } : now, responses);
}

/** Finishes every recent paid Second chance whose finished set's result does not have it yet (the
 *  server stopped after the pass was spent, or the set finished while it was being spent). Run on
 *  the student's own portal load and finished runs (payUnpaidRunCoins). How many were put in.
 *  Never throws. */
export async function finishPaidRescues(clerkId: string, since: string): Promise<number> {
  let applied = 0;
  try {
    const { data, error } = await db()
      .from("quiz_runs")
      .select("id")
      .eq("student_id", clerkId)
      .gte("completed_at", since)
      .not("form->play->>rescued", "is", null)
      // a run with no skill (not a Library skill set) can never be finished: not read again each load
      .not("form->play->>skillId", "is", null)
      .is("result->play->>rescued", null)
      .not("result->play->level", "is", null)
      .limit(20);
    if (error) throw error;
    for (const { id } of (data ?? []) as { id: string }[]) {
      try {
        const run = await getOwnedRun(id, clerkId);
        const questionId = run?.form.play?.rescued;
        if (!run || !questionId || !finishedSet(run)) continue;
        if (await applyRescue(run, await loadResponses(run.id), questionId)) applied++;
      } catch (error) {
        console.error(
          "[play] paid second chance not finished",
          id,
          error instanceof Error ? error.message : error
        );
      }
    }
  } catch (error) {
    console.error(
      "[play] paid second chances not read",
      error instanceof Error ? error.message : error
    );
  }
  return applied;
}

/** A finished skill set with a level in its result. */
function finishedSet(run: RunRecord): run is RunRecord & { result: RunResult } {
  return !!run.completedAt && !!run.result?.play?.level && !!run.form.play?.skillId;
}

/** Puts a paid Second chance into a finished set's result: its level again with the miss put right,
 *  the level-up coins (held now, or kept to be paid later), the answer, and the mark. Safe to run
 *  twice: the coins' key is one-time and withSecondChance adds nothing twice. It never lowers the
 *  skill's level: when the saved row is already as high (later sets moved it on), nothing is saved
 *  and no level-up coins are paid, since those sets paid for that level already; coins already
 *  banked under its key (a first try that stopped before the result) are shown. A failed read of
 *  the saved levels throws before anything is written. The result written, or null when nothing
 *  was. */
async function applyRescue(
  run: RunRecord & { result: RunResult },
  responses: readonly RunResponse[],
  questionId: string
): Promise<RunResult | null> {
  const { coins: runCoins, level, rescued } = run.result.play!;
  if (!level || rescued === questionId) return null;
  const clerkId = run.studentId;
  const skillId = currentSkillId(run.form.play!.skillId!);
  const rows = [...responses].sort((a, b) => a.ordinal - b.ordinal);
  const move = setMove(
    level.from,
    setAnswersOf(rows, questionId),
    rows.length >= SET_SIZE,
    run.form.play!.aim
  );
  let coins: ChanceCoins = null;
  const key = `run:${run.id}:second-chance`;
  // the skill's saved level now, read before any write (a failed read writes nothing)
  const now = move.to > level.to ? await loadLevels72(clerkId) : null;
  if (now && !now.ok) throw new Error("Skill levels could not be loaded");
  const saved = now?.stored.get(skillId)?.level ?? 0;
  // a retry after a first try that saved the level and banked its coins but never wrote the result:
  // the coins are held already, so the line is shown
  if (now && saved >= move.to && (await coinsBanked(clerkId, key))) {
    const multiplier = (await runMultiplier(clerkId, runCoins)) ?? 1;
    const base = coinsFor({
      activity: "skill-set",
      answers: [],
      levelsUp: move.to - level.to,
      multiplier: 1,
    });
    coins = { held: withMultiplier(base.lines, multiplier).total };
  }
  if (now && saved < move.to) {
    // the run's multiplier (its day's when its coins are still unpaid; null: unread)
    const multiplier = await runMultiplier(clerkId, runCoins);
    const base = coinsFor({
      activity: "skill-set",
      answers: [],
      levelsUp: move.to - level.to,
      multiplier: 1,
    });
    const earned = withMultiplier(base.lines, multiplier ?? 1);
    const held =
      multiplier !== null &&
      ((await bankCoins(clerkId, key, "skill-set", earned)) || (await coinsBanked(clerkId, key)));
    // not in the wallet (the multiplier unread, or the write failed): kept, paid later
    coins = held
      ? { held: earned.total }
      : {
          kept: base.lines,
          day: runCoins.unpaid?.day ?? challengeDayKey(new Date(run.completedAt!)),
        };
    // a level up is safe: it is at no risk
    await saveLevels72(clerkId, [
      {
        skillId,
        level: move.to as Level72,
        sets: now.stored.get(skillId)?.sets ?? 1,
        atRisk: false,
      },
    ]);
  }
  return changeRunResult(run.id, clerkId, (r) =>
    withSecondChance(r, questionId, move.to as Level72, coins)
  );
}

/** The run's result with the Second chance in it, applied to the result as it is now: the answer
 *  put right, the level, the coins (a line only when they are held) and the mark. Null when it is
 *  in already (another request saved it): nothing is added twice. An answer put right without the
 *  mark (counted when the set finished, or saved before the mark existed) gets the mark alone. */
export function withSecondChance(
  result: RunResult,
  questionId: string,
  to: Level72,
  coins: ChanceCoins
): RunResult | null {
  const play = result.play;
  if (!play?.level || play.rescued === questionId) return null;
  if (play.answers.some((a) => a.questionId === questionId && a.rescued))
    return { ...result, play: { ...play, rescued: questionId } };
  const answers = play.answers.map((a) =>
    a.questionId === questionId ? { ...a, rescued: true } : a
  );
  let c = play.coins;
  if (coins && "held" in coins)
    c = {
      ...c,
      total: c.total + coins.held,
      lines: [...c.lines, { label: "Second chance level up", coins: coins.held }],
    };
  if (coins && "kept" in coins) {
    const owed = c.unpaid ?? { day: coins.day, source: "skill-set" as const, lines: [] };
    c = { ...c, unpaid: { ...owed, secondChance: coins.kept } };
  }
  return {
    ...result,
    play: { ...play, answers, level: { ...play.level, to }, coins: c, rescued: questionId },
  };
}
