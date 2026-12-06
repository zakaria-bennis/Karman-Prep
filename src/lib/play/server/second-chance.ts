/*
 * Server only. A Second chance (founder, 2026-11-16): after a miss in a skill set, the student spends
 * one they bought on Rewards and the miss counts as right for the level. One a set. If the set
 * already finished, its level is worked out again and a level up pays coins under its own one-time
 * key (`run:<id>:second-chance`), now or, when they cannot be banked yet, later with the run's
 * unpaid coins (unpaid-coins.ts). The result is changed by a guarded write (run-result.ts).
 */
import "server-only";
import type { SupabaseClient } from "@supabase/supabase-js";
import { createAdminClient } from "@/lib/supabase/server";
import { getOwnedRun, loadResponses, updateRun } from "@/lib/assembler/run-store";
import type { RunForm, RunRecord, RunResult, RunView } from "@/lib/assembler/run-types";
import { buildView } from "@/lib/assembler/run-view";
import { coinsFor, withMultiplier } from "@/lib/coins/earn";
import { utcDayKey } from "@/lib/daily-challenge/selection";
import { setAnswersOf, setMove } from "../mastery";
import type { Level72 } from "../types";
import { bankCoins, coinsBanked } from "./coins";
import { loadLevels72, saveLevels72 } from "./levels72";
import { changeRunResult } from "./run-result";
import { runMultiplier } from "./unpaid-coins";

const db = () => createAdminClient() as unknown as SupabaseClient;

/** The Second chance's pass, as Rewards names it. */
const SECOND_CHANCE = "Second chance";

type Line = { label: string; coins: number };
/** A level up's coins: held in the wallet now, or kept to be banked later at `day`'s multiplier. */
export type ChanceCoins = { held: number } | { kept: Line[]; day: string } | null;

export async function spendSecondChance(
  clerkId: string,
  runId: string,
  questionId: string
): Promise<RunView> {
  const run = await getOwnedRun(runId, clerkId);
  const play = run?.form.play;
  if (!run || play?.mode !== "set" || play.rescued) throw new Error("No second chance here");
  if (play.chancePending && play.chancePending !== questionId)
    throw new Error("No second chance here");
  const responses = await loadResponses(run.id);
  const miss = responses.find((r) => r.questionId === questionId && !r.isCorrect);
  if (!miss) throw new Error("No second chance here");
  // claim it first, so only one request spends a pass: a request that finds this question claimed
  // already (a double tap, a retry after a failed save) carries on without spending
  if (play.chancePending !== questionId) {
    const claimed = await claimChance(run, questionId);
    if (claimed === "saved") {
      // the other request saved it while this one waited: show the run as it is now
      const now = await getOwnedRun(runId, clerkId);
      return buildView(now ?? run, responses);
    }
    if (claimed === "mine") {
      // spend the pass, in one step in the database (portal_use_pass, migration 20261122040100)
      const { data: used, error } = await db().rpc("portal_use_pass", {
        p_student: clerkId,
        p_pass: SECOND_CHANCE,
      });
      if (error || used !== true) {
        await releaseChance(run);
        throw new Error("No second chances left");
      }
    }
  }
  const { chancePending: _claim, ...rest } = play;
  const form: RunForm = { ...run.form, play: { ...rest, rescued: questionId } };
  let next: RunRecord = { ...run, form };
  // a set not finished yet: only the miss put right
  if (!run.completedAt || !run.result?.play?.level || !play.skillId) {
    await updateRun(run.id, clerkId, { form });
    return buildView(next, responses);
  }
  // a finished set: its level again, with the miss put right
  const { skillId } = play;
  const { coins: runCoins, level } = run.result.play;
  const rows = [...responses].sort((a, b) => a.ordinal - b.ordinal);
  const move = setMove(level.from, setAnswersOf(rows, questionId), true);
  let coins: ChanceCoins = null;
  if (move.to > level.to) {
    // the run's multiplier (its day's when its coins are still unpaid; null: unread)
    const multiplier = await runMultiplier(clerkId, runCoins);
    const base = coinsFor({
      activity: "skill-set",
      answers: [],
      levelsUp: move.to - level.to,
      multiplier: 1,
    });
    const earned = withMultiplier(base.lines, multiplier ?? 1);
    const key = `run:${run.id}:second-chance`;
    const held =
      multiplier !== null &&
      ((await bankCoins(clerkId, key, "skill-set", earned)) || (await coinsBanked(clerkId, key)));
    // not in the wallet (the multiplier unread, or the write failed): kept, paid later
    coins = held
      ? { held: earned.total }
      : {
          kept: base.lines,
          day: runCoins.unpaid?.day ?? utcDayKey(new Date(run.completedAt)),
        };
    const { stored } = await loadLevels72(clerkId);
    await saveLevels72(clerkId, [
      {
        skillId,
        level: move.to as Level72,
        sets: stored.get(skillId)?.sets ?? 1,
      },
    ]);
  }
  // `rescued` is saved in the same write as the result: if it fails, nothing of the Second chance
  // is saved (its coins neither lost nor half-kept) and the student can try again
  const saved = await changeRunResult(
    run.id,
    clerkId,
    (r) => withSecondChance(r, questionId, move.to as Level72, coins),
    { form }
  );
  if (saved) next = { ...next, result: saved };
  else await updateRun(run.id, clerkId, { form });
  return buildView(next, responses);
}

/** Claims the Second chance for this question on the run's form, written only while nothing is
 *  claimed or rescued. "mine": claimed now (spend the pass); "theirs": another request claimed this
 *  same question first (carry on, no pass); "saved": another request saved it already. Throws when
 *  something else is claimed or the form cannot be written. */
async function claimChance(
  run: RunRecord,
  questionId: string
): Promise<"mine" | "theirs" | "saved"> {
  const play = run.form.play!;
  const form: RunForm = { ...run.form, play: { ...play, chancePending: questionId } };
  const { data, error } = await db()
    .from("quiz_runs")
    .update({ form })
    .eq("id", run.id)
    .eq("student_id", run.studentId)
    .is("form->play->>chancePending", null)
    .is("form->play->>rescued", null)
    .select("id");
  if (error) throw new Error("Run could not be saved");
  if (data?.length) return "mine";
  const now = (await getOwnedRun(run.id, run.studentId))?.form.play;
  if (now?.rescued === questionId) return "saved";
  if (now?.chancePending === questionId) return "theirs";
  throw new Error("No second chance here");
}

/** Takes the claim back (the pass could not be spent), so the student can try again. */
async function releaseChance(run: RunRecord) {
  const { chancePending: _claim, ...play } = run.form.play!;
  await updateRun(run.id, run.studentId, { form: { ...run.form, play } });
}

/** The run's result with the Second chance in it, applied to the result as it is now: the answer
 *  put right, the level, and the coins (a line only when they are held). Null when that answer is
 *  put right already (another request saved this Second chance): nothing is added twice. */
export function withSecondChance(
  result: RunResult,
  questionId: string,
  to: Level72,
  coins: ChanceCoins
): RunResult | null {
  const play = result.play;
  if (!play?.level) return null;
  if (play.answers.some((a) => a.questionId === questionId && a.rescued)) return null;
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
  return { ...result, play: { ...play, answers, level: { ...play.level, to }, coins: c } };
}
