/*
 * Server only. What a portal run (or a Daily 10) does when it finishes: moves the 72 skills' levels
 * by the founder's rules, works out the coins, and says what happened for the ending. It writes
 * nothing about this run: it returns the writes, as absolute values beside the values they were
 * worked out from, and the request that claims the run applies them once (finish-run.ts, note d,
 * 2026-12-05). Earlier runs' unpaid coins and paid Second chances are settled first, so the levels
 * and the wallet are read as they truly stand.
 */
import "server-only";
import { dailyTenDays } from "@/lib/assembler/run-store";
import type { RunRecord, RunResponse, RunResult } from "@/lib/assembler/run-types";
import { sourceInRun } from "@/lib/assembler/variant-source";
import { coinsFor, type CoinActivity } from "@/lib/coins/earn";
import { utcDayKey } from "@/lib/daily-challenge/selection";
import { skill72 } from "@/lib/skills/ids72";
import { streaks } from "@/lib/student/streak";
import { dailyMoves, setAnswersOf, setMove } from "../mastery";
import type { Level72, PlayForm, PlayResult } from "../types";
import { answeredBefore } from "./answered-before";
import { coinBalance, currentMultiplierRead, runCoinsOf, savedDays, type RunBank } from "./coins";
import { loadLevels72 } from "./levels72";
import { bestEndless, HEARTS, SET_SIZE } from "./play-runs";
import { skills72Of } from "./pool72";
import { reviewRowsFor, type ReviewRow } from "./reviews";
import { payUnpaidRunCoins } from "./unpaid-coins";

const ACTIVITY: Record<PlayForm["mode"], CoinActivity> = {
  set: "skill-set",
  daily: "daily-ten",
  endless: "endless",
  review: "review",
  trial: "time-trial",
};

/** A 72-skill's level and set count. */
export type Level72Row = { level: Level72; sets: number };

/** A portal run's writes, applied once by the request that claims the run. */
export type PlayWrites = {
  /** Each 72-skill's level and set count after the run, and as read before it (null: no row). */
  levels72: { skillId: string; before: Level72Row | null; after: Level72Row }[];
  reviews: ReviewRow[];
  /** The run's coins, banked once under `run:<id>`; null when they are kept unpaid. */
  coins: RunBank | null;
};

/** The levels could not be read: a level or a set count worked out now would write over the real
 *  one, so the run is not finished now and can be finished again later. */
export class LevelsUnreadError extends Error {
  constructor() {
    super("Skill levels could not be loaded");
  }
}

/**
 * A finishing portal run's result and writes. Undefined for a run that is not a portal run, or when
 * something else fails (the run then finishes without these extras, as before). Throws
 * LevelsUnreadError when a skill set or a Daily 10 cannot read the levels it would save.
 */
export async function planPlay(
  run: RunRecord,
  responses: readonly RunResponse[],
  result: RunResult
): Promise<{ play: PlayResult; writes: PlayWrites } | undefined> {
  const play = run.form.play;
  if (!play) return undefined;
  try {
    const clerkId = run.studentId;
    const rows = [...responses].sort((a, b) => a.ordinal - b.ordinal);
    // earlier runs first: their unpaid coins banked (the count-up starts from the true balance) and
    // their paid Second chances put in, so this run's levels are read after any level those save
    await payUnpaidRunCoins(clerkId);
    const [filed, { levels, stored, ok }, before, multiplier, walletBefore] = await Promise.all([
      play.skillId && play.mode === "set"
        ? Promise.resolve(new Map<string, ReturnType<typeof skill72>>())
        : skills72Of(
            rows.map((r) => ({
              questionId: r.questionId,
              catalogSkillId: r.skillId,
              sourceId: sourceInRun(run.form, r.questionId),
            }))
          ),
      // the levels before this run: its own answers, saved already, must not move them twice
      loadLevels72(clerkId, run.id),
      answeredBefore(
        clerkId,
        run.id,
        rows.map((r) => r.questionId)
      ),
      currentMultiplierRead(clerkId),
      coinBalance(clerkId),
    ]);
    if (!ok && (play.mode === "set" || play.mode === "daily")) throw new LevelsUnreadError();
    const skillOf = (r: RunResponse) =>
      skill72(play.skills?.[r.questionId]?.s ?? "") ??
      (play.mode === "set" ? skill72(play.skillId ?? "") : filed.get(r.questionId)) ??
      null;
    const answers = rows.map((r) => ({
      questionId: r.questionId,
      skill: skillOf(r)?.name ?? "",
      skillId: skillOf(r)?.id ?? "",
      ok: r.isCorrect,
      rescued: play.rescued === r.questionId,
      ...(play.reviews?.includes(r.questionId) ? { review: true } : {}),
      seconds: r.seconds,
    }));
    const out: PlayResult = {
      mode: play.mode,
      answers: answers.map(({ skillId: _id, ...a }) => a),
      coins: { total: 0, lines: [], multiplier: multiplier ?? 1, walletBefore },
    };
    const writes: PlayWrites = { levels72: [], reviews: [], coins: null };
    const was = (id: string) => stored.get(id) ?? null;
    let levelsUp = 0;
    let streakUnread: string | null = null;
    if (play.mode === "set" && play.skillId) {
      const skill = skill72(play.skillId)!;
      const from = levels.get(skill.id) ?? 0;
      const complete = rows.length >= (run.form.adaptive?.size ?? SET_SIZE);
      // an answer given with the hint open does not count toward the run (mastery.ts)
      const move = setMove(from, setAnswersOf(rows, play.rescued), complete);
      levelsUp = move.to - move.from;
      out.level = { skillId: skill.id, skill: skill.name, from: move.from, to: move.to };
      // a Second chance paid before the set finished is counted here, level and all
      if (play.rescued) out.rescued = play.rescued;
      if (complete)
        writes.levels72.push({
          skillId: skill.id,
          before: was(skill.id),
          after: { level: move.to, sets: (was(skill.id)?.sets ?? 0) + 1 },
        });
    }
    if (play.mode === "daily") {
      const moves = dailyMoves(
        (id) => levels.get(id) ?? 0,
        answers.filter((a) => a.skillId).map((a) => ({ skillId: a.skillId, ok: a.ok }))
      );
      levelsUp = moves.filter((m) => m.to > m.from).length;
      out.moves = moves.map((m) => ({ ...m, skill: skill72(m.skillId)?.name ?? "" }));
      for (const m of moves)
        writes.levels72.push({
          skillId: m.skillId,
          before: was(m.skillId),
          after: { level: m.to, sets: was(m.skillId)?.sets ?? 0 },
        });
      const [days, saved] = await Promise.all([
        dailyTenDays(clerkId).catch(() => [] as string[]),
        savedDays(clerkId),
      ]);
      const today = run.scope ?? "";
      const run_ = streaks([...new Set([...days, ...saved, today])].filter(Boolean).sort(), today);
      // the Daily 10 days unread when the run finished (finishRun): no streak shown, coins kept unpaid
      if (result.streak === undefined) streakUnread = run.scope ?? utcDayKey(new Date());
      else out.streak = { days: result.streak, best: run_.longest };
    }
    // every skill touched moves along its spaced-review schedule (a miss: back tomorrow)
    writes.reviews = await reviewRowsFor(
      clerkId,
      answers.map((a) => ({ skillId: a.skillId, ok: a.ok || a.rescued })),
      play.mode === "daily" && run.scope ? run.scope : utcDayKey(new Date())
    ).catch(() => []);
    if (play.mode === "endless") {
      out.endless = {
        run: answers.filter((a) => a.ok).length,
        best: await bestEndless(clerkId, run.scope ?? "", run.id),
        hearts: play.hearts ?? HEARTS,
      };
    }
    const earned = coinsFor({
      activity: ACTIVITY[play.mode],
      answers: rows.map((r) => ({
        ok: r.isCorrect,
        difficulty: r.difficulty,
        level: levels.get(skillOf(r)?.id ?? "") ?? 0,
        before: before.get(r.questionId) ?? 0,
      })),
      levelsUp,
      streakDays: out.streak?.days,
      multiplier: multiplier ?? 1,
    });
    const { shown, bank } = runCoinsOf(
      `run:${run.id}`,
      ACTIVITY[play.mode],
      earned,
      streakUnread ? null : multiplier,
      utcDayKey(new Date())
    );
    if (shown.unpaid && streakUnread) shown.unpaid.streakDay = streakUnread;
    out.coins = { ...shown, multiplier: multiplier ?? 1, walletBefore };
    writes.coins = bank;
    return { play: out, writes };
  } catch (error) {
    if (error instanceof LevelsUnreadError) throw error;
    console.error("[play] finish extras", error instanceof Error ? error.message : error);
    return undefined;
  }
}
