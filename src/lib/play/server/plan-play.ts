/*
 * Server only. What a portal run (or a Daily 10) does when it finishes: moves the skills' levels
 * by the founder's rules, works out the coins, and says what happened for the ending. It writes
 * nothing about this run: it returns the writes, as absolute values beside the values they were
 * worked out from, and the request that claims the run applies them once (finish-run.ts, note d,
 * 2026-12-05). Earlier runs' unpaid coins and paid Second chances are settled beside the reads; when
 * that changed anything, the levels and the wallet are read again, so they are read as they truly
 * stand without an extra wait on a normal finish.
 */
import "server-only";
import type { RunRecord, RunResponse, RunResult } from "@/lib/assembler/run-types";
import { sourceInRun } from "@/lib/assembler/variant-source";
import { answerCoins, coinsFor, RIGHT_LABEL, type CoinActivity } from "@/lib/coins/earn";
import { challengeDayKey } from "@/lib/daily-challenge/selection";
import { halfAnswered } from "@/lib/student/time-trial";
import { skill72 } from "@/lib/skills/ids72";
import { dayZoneOf } from "@/lib/student/own-day";
import { dayKey } from "@/lib/student/streak";
import { startAnswerReads } from "@/lib/student/skill-levels-server";
import { DAILY_TOP_LEVEL, dailyMoves, SET_SIZE, setAnswersOf, setMove } from "../mastery";
import type { Level72, PlayForm, PlayResult } from "../types";
import { historyBefore } from "./answered-before";
import { currentMultiplierRead, runCoinsOf, walletRead, type RunBank } from "./coins";
import { loadLevels72 } from "./levels72";
import { newlyTried } from "./first-tries";
import { bestEndless, HEARTS } from "./play-runs";
import { skills72Of } from "./pool72";
import { loadReviews, reviewRowsFor, type ReviewRow } from "./reviews";
import { settleEarlierRuns } from "./unpaid-coins";

const ACTIVITY: Record<PlayForm["mode"], CoinActivity> = {
  set: "skill-set",
  daily: "daily-ten",
  endless: "endless",
  review: "review",
  trial: "time-trial",
};

/** A Library skill's level, set count, and whether the level is at risk. */
export type Level72Row = { level: Level72; sets: number; atRisk: boolean };

/** A portal run's writes, applied once by the request that claims the run. */
export type PlayWrites = {
  /** Each Library skill's level and set count after the run, and as read before it (null: no row). */
  levels72: { skillId: string; before: Level72Row | null; after: Level72Row }[];
  reviews: ReviewRow[];
  /** The run's coins, banked once under `run:<id>`; null when they are kept unpaid. */
  coins: RunBank | null;
  /** The skills tried for the first time, each paid once for ever beside `coins` (first-tries.ts). A claim
   *  written before these existed has none. */
  firstTries?: string[];
};

/**
 * A finishing portal run's result and writes. Undefined for a run that is not a portal run, or when
 * something else fails (the run then finishes without these extras, as before). When the levels
 * cannot be read (twice), the run finishes with no level change and no level written: a level or a
 * set count worked out from nothing would write over the real one.
 */
export async function planPlay(
  run: RunRecord,
  responses: readonly RunResponse[],
  result: RunResult,
  /** What still puts the streak in `result` (finish-run.ts): waited for before it is read there. */
  streakRead?: Promise<unknown>
): Promise<{ play: PlayResult; writes: PlayWrites } | undefined> {
  const play = run.form.play;
  if (!play) return undefined;
  try {
    const clerkId = run.studentId;
    const rows = [...responses].sort((a, b) => a.ordinal - b.ordinal);
    // earlier runs' unpaid coins and paid Second chances, settled beside the reads: when that
    // changed a level or the wallet, the reads are made again after it
    const settling = settleEarlierRuns(clerkId);
    const reads = () => readAll(run, rows, play);
    let read = await reads();
    if (await settling) read = await reads();
    // levels or repeats unread: read once more before finishing without them
    if (!read[1].ok || !read[2].times) read = await reads();
    await streakRead;
    const [
      filed,
      { levels, stored, ok, earned: inARow },
      { times: before, missedAt },
      multiplier,
      { coins: walletBefore },
      schedule,
      best,
      firstTries,
      ownDay,
    ] = read;
    if (!ok) console.error("[play] finish without a level change: levels unread", run.id);
    const skillOf = (r: RunResponse) => skillIn(play, filed, r);
    const answers = rows.map((r) => ({
      questionId: r.questionId,
      skill: skillOf(r)?.name ?? "",
      skillId: skillOf(r)?.id ?? "",
      ok: r.isCorrect,
      rescued: play.rescued === r.questionId,
      ...(play.reviews?.includes(r.questionId) ? { review: true } : {}),
      ...(missedAt.has(r.questionId) ? { missedAt: missedAt.get(r.questionId) } : {}),
      seconds: r.seconds,
    }));
    const out: PlayResult = {
      mode: play.mode,
      answers: answers.map(({ skillId: _id, ...a }) => a),
      coins: { total: 0, lines: [], multiplier: multiplier ?? 1, walletBefore },
    };
    const writes: PlayWrites = { levels72: [], reviews: [], coins: null };
    const was = (id: string) => stored.get(id) ?? null;
    const risky = (id: string) => was(id)?.atRisk === true;
    let levelsUp = 0;
    let streakUnread: string | null = null;
    // a Second chance paid before the set finished is counted here, level and all (with the levels
    // unread there is no level to move: its answer is still put right, and marked done)
    if (play.mode === "set" && play.rescued) out.rescued = play.rescued;
    if (play.mode === "set" && play.skillId && ok) {
      const skill = skill72(play.skillId)!;
      const from = levels.get(skill.id) ?? 0;
      const complete = rows.length >= SET_SIZE;
      // an answer given with the hint open does not count toward the run (mastery.ts)
      const move = setMove(from, setAnswersOf(rows, play.rescued), complete, play.aim);
      levelsUp = move.to - move.from;
      out.level = { skillId: skill.id, skill: skill.name, from: move.from, to: move.to };
      // a shorter set in a skill with no level saved keeps the one it had: with none saved, the level is
      // read from the answers (level72.ts), and three right in this set would still show as Bronze
      if (complete || !was(skill.id))
        writes.levels72.push({
          skillId: skill.id,
          before: was(skill.id),
          after: {
            level: move.to,
            sets: (was(skill.id)?.sets ?? 0) + (complete ? 1 : 0),
            atRisk: risky(skill.id) && !move.clears,
          },
        });
      if (complete && risky(skill.id) && move.clears && move.to === from)
        out.risks = [{ skillId: skill.id, skill: skill.name, level: from, now: "saved" }];
    }
    // across several skills: the Daily 10, or a Domain quiz (a set with no one skill of its own), by one rule
    if (play.mode === "daily" || (play.mode === "set" && !play.skillId)) {
      const moves = ok
        ? dailyMoves(
            (id) => levels.get(id) ?? 0,
            answers.filter((a) => a.skillId).map((a) => ({ skillId: a.skillId, ok: a.ok })),
            { atRisk: risky, earned: (id) => inARow.has(id) }
          )
        : [];
      const nameOf = (id: string) => skill72(id)?.name ?? "";
      levelsUp = moves.filter((m) => m.to > m.from).length;
      out.moves = moves
        .filter((m) => m.to !== m.from)
        .map(({ skillId, from, to }) => ({ skillId, from, to, skill: nameOf(skillId) }));
      out.risks = moves.flatMap(({ skillId, to, risk }) =>
        risk ? [{ skillId, skill: nameOf(skillId), level: to, now: risk }] : []
      );
      for (const m of moves)
        writes.levels72.push({
          skillId: m.skillId,
          before: was(m.skillId),
          after: { level: m.to, sets: was(m.skillId)?.sets ?? 0, atRisk: m.risk === "at" },
        });
      // a Silver with none saved is read from the answers (level72.ts), this ten's now among them, and those
      // could make it Gold: it is saved as it stands
      const moved = new Set(moves.map((m) => m.skillId));
      for (const id of ok ? new Set(answers.map((a) => a.skillId)) : [])
        if (levels.get(id) === DAILY_TOP_LEVEL && !was(id) && !moved.has(id))
          writes.levels72.push({
            skillId: id,
            before: null,
            after: { level: DAILY_TOP_LEVEL, sets: 0, atRisk: false },
          });
    }
    if (play.mode === "daily") {
      // the days unread when the run finished (finishRun): no streak shown, coins kept unpaid
      if (result.streak === undefined) streakUnread = run.scope ?? challengeDayKey(new Date());
      else out.streak = { days: result.streak };
    }
    // every skill touched moves along its spaced-review schedule (a miss: back tomorrow)
    writes.reviews = reviewRowsFor(
      schedule,
      answers
        // a mistake left blank says nothing about its skill
        .filter((a) => !run.form.blank?.includes(a.questionId))
        .map((a) => ({ skillId: a.skillId, ok: a.ok || a.rescued })),
      // the student's own day: in the evening out west it is already tomorrow in Central
      play.mode === "daily" && run.scope ? run.scope : ownDay
    );
    if (play.mode === "endless") {
      out.endless = {
        run: answers.filter((a) => a.ok).length,
        best,
        hearts: play.hearts ?? HEARTS,
      };
    }
    const paying = rows.map((r) => ({
      ok: r.isCorrect,
      difficulty: r.difficulty,
      level: levels.get(skillOf(r)?.id ?? "") ?? 0,
      before: before?.get(r.questionId) ?? 0,
    }));
    // repeats unread: the right answers' full coins are kept beside the unpaid lines and shrunk when
    // they are paid, so a repeat never pays in full (reliability A8)
    const repeatsUnread = before
      ? []
      : rows
          .map((r, i) => ({ questionId: r.questionId, coins: answerCoins(paying[i]) }))
          .filter((r) => r.coins > 0);
    // a question left blank in a time trial is no answer: a round handed in with none pays nothing, and one
    // with fewer than half pays only its right answers
    const given = paying.filter((_, i) => rows[i].studentAnswer !== "");
    const earned = coinsFor({
      activity: ACTIVITY[play.mode],
      answers: given,
      finished: play.mode !== "trial" || halfAnswered(given.length, rows.length),
      levelsUp,
      streakDays: out.streak?.days,
      multiplier: multiplier ?? 1,
    });
    const { shown, bank } = runCoinsOf(
      `run:${run.id}`,
      ACTIVITY[play.mode],
      earned,
      streakUnread || repeatsUnread.length ? null : multiplier,
      challengeDayKey(new Date())
    );
    if (shown.unpaid && streakUnread) shown.unpaid.streakDay = streakUnread;
    if (shown.unpaid && repeatsUnread.length) {
      shown.unpaid.lines = shown.unpaid.lines.filter((l) => l.label !== RIGHT_LABEL);
      shown.unpaid.right = repeatsUnread;
    }
    out.coins = { ...shown, multiplier: multiplier ?? 1, walletBefore };
    writes.coins = bank;
    // with the run's own coins kept unpaid: none now, and the skill's next try pays
    if (bank) writes.firstTries = firstTries;
    return { play: out, writes };
  } catch (error) {
    console.error("[play] finish extras", error instanceof Error ? error.message : error);
    return undefined;
  }
}

type Filed = ReadonlyMap<string, ReturnType<typeof skill72>>;

/** A question's Library skill: the one the run wrote down, a set's own, or the one it is filed under. */
const skillIn = (play: PlayForm, filed: Filed, r: RunResponse) =>
  skill72(play.skills?.[r.questionId]?.s ?? "") ??
  (play.mode === "set" && play.skillId ? skill72(play.skillId) : filed.get(r.questionId)) ??
  null;

/** What a finish reads: the questions' Library skills, the levels before this run, the questions answered
 *  before, the multiplier, the wallet, the review schedule, the endless run to beat and
 *  the skills tried for the first time. */
function readAll(run: RunRecord, rows: readonly RunResponse[], play: PlayForm) {
  const clerkId = run.studentId;
  // first: it reads in steps, and a request opens only six reads at once
  const skills: Promise<Filed> =
    play.skillId && play.mode === "set"
      ? Promise.resolve(new Map())
      : skills72Of(
          rows.map((r) => ({
            questionId: r.questionId,
            catalogSkillId: r.skillId,
            sourceId: sourceInRun(run.form, r.questionId),
          }))
        );
  const answers = startAnswerReads(clerkId);
  const wallet = walletRead(clerkId);
  // an answer is a try, right or wrong; a question left blank is not
  const given = rows.filter(
    (r) => r.studentAnswer !== "" && !run.form.blank?.includes(r.questionId)
  );
  return Promise.all([
    skills,
    // the levels before this run: its own answers, saved already, must not move them twice
    loadLevels72(clerkId, run.id, answers),
    historyBefore(
      clerkId,
      run.id,
      rows.map((r) => r.questionId),
      play.mode === "review"
    ),
    currentMultiplierRead(clerkId),
    wallet,
    loadReviews(clerkId),
    play.mode === "endless" ? bestEndless(clerkId, run.scope ?? "", run.id) : 0,
    Promise.all([skills, wallet]).then(([filed, { keys }]) =>
      newlyTried(
        clerkId,
        run.id,
        given.flatMap((r) => skillIn(play, filed, r)?.id ?? []),
        keys,
        answers.practice
      )
    ),
    // a Daily 10 carries its day; unread, Central's
    play.mode === "daily" && run.scope
      ? run.scope
      : dayZoneOf(clerkId).then(
          (zone) => dayKey(new Date(), zone),
          () => challengeDayKey(new Date())
        ),
  ]);
}
