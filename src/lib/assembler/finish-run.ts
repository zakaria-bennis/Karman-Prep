/*
 * Server only. Finishing a run: its levels by the kind's rule, its tokens, streak, predicted scores,
 * and for a portal run its Library skill levels and coins (plan-play.ts). Worked out first with no
 * writes, then claimed, applied and saved by one request (finish-claim.ts, note d, 2026-12-05).
 */
import "server-only";
import { applyMeasured, applyQuizSkill, effective, NOT_STARTED } from "@/lib/levels/rules";
import { loadStoredLevels } from "@/lib/levels/server";
import { keptDaysRead } from "@/lib/student/kept-days";
import { streaks } from "@/lib/student/streak";
import { planPlay } from "@/lib/play/server/plan-play";
import { completeHomeworkOf } from "@/lib/play/server/mistake-homework";
import { playOver } from "@/lib/play/server/play-runs";
import { reachedGold, rememberSoon } from "@/lib/portal/characters-kept";
import { creditOf } from "@/lib/subskills/map";
import { recordDiagnosticResult } from "./diagnostic-record";
import { applyPlan, claimFinish, completeFinish, type FinishPlan } from "./finish-claim";
import type { Section } from "./forms";
import { getOwnedRun, tokensForRun } from "./run-store";
import type { RunRecord, RunResponse, RunView } from "./run-types";
import { buildView, isSectionDone, sectionQuestionIds, summarise } from "./run-view";
import { diagnosticSectionScore, predictedTotal, sectionScore } from "./score";
import { finishTimeTrial } from "./time-trial-run";
import { sourceInRun } from "./variant-source";

/** How long a request that lost the claim waits for the one that holds it to finish. */
const WAIT_MS = 4_000;
const WAIT_STEP_MS = 250;

/** Whether every question a run asks has its answer (or an endless run is over). */
export function isDue(run: RunRecord, responses: readonly RunResponse[]): boolean {
  if (run.form.grading === "instant")
    return (
      responses.length >= (run.form.adaptive?.size ?? sectionQuestionIds(run, 0).length) ||
      playOver(run, responses)
    );
  const done = new Set(responses.map((r) => r.questionId));
  return run.form.sections.every((_, i) => isSectionDone(run, i, done));
}

/** Finishes a run once. `won`: this request finished it (only then is a time trial's round stored,
 *  by the caller). A request that loses the claim writes nothing and returns the run as stored,
 *  finished when the other request finishes within a few seconds. A finish that fails (a database
 *  error before the claim or on the result's write) never throws: the run comes back unfinished and
 *  the client asks again (`finishing`, viewAfterFinish), which tries the finish again. */
export async function finishRun(
  run: RunRecord,
  responses: readonly RunResponse[]
): Promise<{ run: RunRecord; won: boolean }> {
  if (run.completedAt) return { run, won: false };
  const done = await finishOnce(run, responses).catch((error: unknown) => {
    console.error(
      "[finish] not finished yet",
      run.id,
      error instanceof Error ? error.message : error
    );
    return { run, won: false };
  });
  const { result, completedAt } = done.run;
  if (done.won && run.kind === "diagnostic" && result?.predicted && completedAt)
    await recordDiagnosticResult(run.studentId, result.predicted, completedAt);
  if (done.won && reachedGold(result?.play)) rememberSoon(run.studentId);
  if (done.won) await completeHomeworkOf(done.run);
  return done;
}

async function finishOnce(
  run: RunRecord,
  responses: readonly RunResponse[]
): Promise<{ run: RunRecord; won: boolean }> {
  const plan = await planFinish(run, responses, new Date());
  const claim = await claimFinish(run.id, run.studentId, plan);
  if (!claim) return { run: await whenFinished(run), won: false };
  const result = await applyPlan(run.id, run.studentId, claim.plan);
  const completedAt = new Date().toISOString();
  // taken over as stale meanwhile: the run as the other request saves it
  if (!(await completeFinish(run.id, run.studentId, claim.token, completedAt, result)))
    return { run: (await getOwnedRun(run.id, run.studentId)) ?? run, won: false };
  return { run: { ...run, completedAt, result }, won: true };
}

/** A run's view after its finish was tried. One whose every answer is in but which is still not
 *  finished (another request holds its finish, or the finish failed) says `finishing`: the client
 *  shows it is busy and asks again, never a question or the first module. */
export function viewAfterFinish(run: RunRecord, responses: readonly RunResponse[]): RunView {
  const view = buildView(run, responses);
  return !run.completedAt && isDue(run, responses) ? { ...view, finishing: true } : view;
}

/** A run whose answers are all in but which is not finished (its finish failed, or the request that
 *  claimed it stopped) is finished now. Run where a run is opened or an answer is sent again. */
export async function finishIfDue(
  run: RunRecord,
  responses: readonly RunResponse[]
): Promise<RunRecord> {
  if (run.completedAt || !isDue(run, responses)) return run;
  const done = await finishRun(run, responses);
  if (!done.won || done.run.kind !== "time-trial") return done.run;
  // the module's time as the answers recorded it (the device's own count is not known here)
  const seconds = responses.reduce((sum, r) => sum + r.seconds, 0);
  return finishTimeTrial(done.run, responses, seconds);
}

async function whenFinished(run: RunRecord): Promise<RunRecord> {
  for (let waited = 0; ; waited += WAIT_STEP_MS) {
    const now = await getOwnedRun(run.id, run.studentId);
    if (!now || now.completedAt || waited >= WAIT_MS) return now ?? run;
    await new Promise((go) => setTimeout(go, WAIT_STEP_MS));
  }
}

/** Everything the finish writes, worked out from reads only. */
async function planFinish(
  run: RunRecord,
  responses: readonly RunResponse[],
  now: Date
): Promise<FinishPlan> {
  const keyOf = (r: RunResponse) =>
    creditOf(r.questionId, sourceInRun(run.form, r.questionId), r.skillId).subSkillId;
  const levels: FinishPlan["levels"] = [];
  const moves = new Map<string, { from: number; to: number }>();
  if (run.kind === "domain-quiz" || run.kind === "full-test" || run.kind === "diagnostic") {
    const stored = await loadStoredLevels(run.studentId);
    const bySkill = new Map<string, RunResponse[]>();
    for (const r of responses) bySkill.set(keyOf(r), [...(bySkill.get(keyOf(r)) ?? []), r]);
    for (const [skillId, rows] of bySkill) {
      const before = stored.get(skillId) ?? NOT_STARTED;
      const from = effective(before, now).level;
      const after =
        run.kind === "domain-quiz"
          ? applyQuizSkill(
              before,
              rows.map((r) => ({ correct: r.isCorrect, usedHint: r.usedHint })),
              now
            ).state
          : applyMeasured(before, rows.length, now);
      levels.push({ skillId, before: stored.get(skillId) ?? null, after });
      moves.set(skillId, { from, to: after.level });
    }
  }
  const withMoves = responses.map((r) => {
    const m = moves.get(keyOf(r));
    return m
      ? {
          ...r,
          levelBefore: m.from as RunResponse["levelBefore"],
          levelAfter: m.to as RunResponse["levelAfter"],
        }
      : r;
  });
  // a portal run's answers earn no tokens (runs.ts answerQuestion): it banks coins, below
  const tokens = run.form.play ? 0 : await tokensForRun(run.id, run.studentId);
  const result = summarise(run, withMoves, tokens, keyOf);
  // a time trial counts its own (time-trial-run.ts)
  if (run.form.grading === "end" && run.form.play?.mode === "review")
    result.answered = responses.filter((r) => r.studentAnswer !== "").length;
  if (run.kind === "full-test" || run.kind === "diagnostic") {
    const scored = (section: Section) => {
      const keys = run.form.sections.filter((s) => s.subject === section).map((s) => s.key);
      const rows = (key: string | undefined) =>
        responses
          .filter((r) => r.sectionKey === key)
          .map((r) => ({ difficulty: r.difficulty, correct: r.isCorrect }));
      return run.kind === "full-test"
        ? sectionScore({ section, module1: rows(keys[0]), module2: rows(keys[1]) })
        : diagnosticSectionScore(rows(keys[0]));
    };
    const reading = scored("reading");
    const math = scored("math");
    result.predicted = { reading, math, total: predictedTotal({ reading, math }) };
  }
  const streak = async () => {
    if (run.kind !== "daily-ten") return;
    const days = await keptDaysRead(run.studentId);
    const day = run.scope ?? run.runKey.replace("daily-ten:", "");
    // unread: no streak now (the ending shows none); its coins wait unpaid (play/server/unpaid-coins.ts)
    if (days) result.streak = streaks([...days, day], day).current;
  };
  // a portal run (or a Daily 10): the skills' levels, the coins, the endless run's best, read beside the
  // days of the streak and worked out once those are in the result
  const streakRead = streak();
  streakRead.catch(() => undefined);
  const played = run.form.play ? await planPlay(run, responses, result, streakRead) : undefined;
  await streakRead;
  if (played) result.play = played.play;
  return { result, levels, play: played?.writes ?? null };
}
