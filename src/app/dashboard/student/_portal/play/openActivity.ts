// Opening an activity: the start action a play request calls, and what it gives the layer. Apart from
// the layer (PlayLayer.tsx, loaded on demand) so a Start press calls it at once, while the layer's
// code may still be loading (sub-second starts, 2026-12-04).
import {
  actionChallengeToday,
  actionStartReview,
  type ChallengeToday,
} from "@/app/learn/play-actions";
import { actionResumeRun } from "@/app/learn/quiz-run-actions";
import { actionOpenRemix } from "@/app/learn/remix-actions";
import {
  HOMEWORK_FINISHED,
  HOMEWORK_TAKEN_BACK,
  NOTHING_TO_REVIEW,
  PRACTICE_ENDED,
} from "@/lib/play/nothing-to-review";
import { clockOffset } from "@/lib/quiz/server-clock";
import type { RemixToPlay } from "@/lib/remix/remix";
import type { Left } from "@/lib/student/strategy-left";
import { readLeft } from "./strategyLeft";
import type { RunView } from "@/lib/assembler/run-types";
import { actionStartReviewSet } from "@/lib/portal/review-set-actions";
import { keptFeedback } from "@/lib/quiz/workspace";
import { takeDailyMix } from "./dailyMix";
import { postStart } from "./postStart";
import { aheadOf, takeWarm } from "./warm";
import type { LocalQuestion } from "./LocalPlay";
import type { Kept } from "./resume";
import type { PlayRequest } from "./usePlay";

export type Opened =
  /** `chances`: second chances held (a skill set's), read after the run is on screen. `offset`: how
   *  far the server's clock is ahead of this device's (ms), measured once as the run arrived, so a
   *  time trial counts down from the server's start. */
  | { kind: "run"; view: RunView; seed: string; chances: number; offset: number }
  | { kind: "challenge"; today: ChallengeToday }
  | { kind: "remix"; remix: RemixToPlay }
  /** `left`: where a strategy quiz was left halfway. `key`: where its answers and place are kept for this tab (resume.ts); none for a made-up play. */
  | {
      kind: "local";
      questions: LocalQuestion[];
      title: string;
      seed?: string;
      key?: string;
      left?: Left | null;
    };

/** `gone`: an activity reopened after a reload that is no longer the student's (not theirs, not
 *  there, today's challenge answered); the layer closes without a word and lets it go. `keep`: it
 *  could not be reached, even asked twice; the layer closes onto the portal and keeps it for the
 *  next load. */
export type Failed = {
  error: string;
  limit?: boolean;
  done?: boolean;
  gone?: boolean;
  keep?: boolean;
};

export type Opening = Promise<Opened | Failed>;

/** A start's answer, whichever way it was asked for (an action, or ahead of the press: warm.ts). */
export type StartAnswer =
  | { ok: true; value: { view: RunView; seed: string } }
  | { ok: false; error: string; limit?: boolean };

export async function runOpened(start: Promise<StartAnswer>): Opening {
  const r = await start;
  if (!r.ok) return { error: r.error, limit: r.limit };
  const view = r.value.view;
  return { kind: "run", view, seed: r.value.seed, chances: 0, offset: clockOffset(view) };
}

/** Asks for the request's start. A skill set's second chances are not asked here: actions run
 *  one at a time, so asking with the start kept the first question waiting a whole round trip more;
 *  the layer asks once the run is on screen. */
export async function openActivity(
  request: PlayRequest,
  /** The signed-in Clerk id the Daily 10 read is kept under (play/dailyMix.ts). */
  who?: string | null
): Opening {
  const fail = (r: { error: string; limit?: boolean }) => ({ error: r.error, limit: r.limit });
  const run = runOpened;
  const orNothing = (r: Opened | Failed) =>
    "error" in r &&
    [NOTHING_TO_REVIEW, HOMEWORK_TAKEN_BACK, HOMEWORK_FINISHED, PRACTICE_ENDED].includes(r.error)
      ? { ...r, done: true }
      : r;
  // made ready before it was pressed; one that failed is asked for again here
  const ahead = await takeWarm(request, who)?.catch(() => null);
  if (ahead && !("error" in ahead)) return ahead;
  // not an action where there is a choice: those run one at a time, so behind a start that never answered
  // Try again, and then the quiz's own Submit, would wait for ever
  const asked = aheadOf(request);
  if (asked) return run(postStart(asked) as Promise<StartAnswer>).then(orNothing);
  switch (request.kind) {
    case "daily":
      // the start page's read of today's ten, when it made one (dailyMix.ts)
      return run(takeDailyMix(who));
    case "review":
      if (request.setId) return run(actionStartReviewSet({ setId: request.setId }));
      return run(
        actionStartReview({
          skillId: request.skillId,
          questionIds: request.questionIds,
          exam: request.exam,
        })
      ).then(orNothing);
    case "challenge": {
      const r = await actionChallengeToday();
      if (!r.ok) return fail(r);
      // with nothing left to answer the quiz screen would wait on its questions forever (seen on the
      // live site, 2026-12-03, after the day's challenge was answered): say so instead
      const today = r.value;
      if (!today.open.length)
        return {
          error: "You've answered today's challenge. New questions come tomorrow.",
          done: true,
        };
      if (!today.questions.some((q) => today.open.includes(q.subject)))
        return { error: "Today's challenge isn't ready yet. Try again in a little while." };
      return { kind: "challenge", today };
    }
    case "remix": {
      const remix = await actionOpenRemix(request.remixId);
      return remix
        ? { kind: "remix", remix }
        : { error: "We couldn't open that question. Try again." };
    }
    case "strategy":
      return {
        kind: "local",
        questions: request.questions,
        title: request.skill,
        key: Math.random().toString(16).slice(2, 10).padEnd(8, "0"),
        left: await readLeft(request.skillId, request.questions),
      };
    case "demo":
      return { kind: "local", questions: request.questions, title: request.title };
  }
  throw new Error(`${request.kind}: asked for above`);
}

/** Try again on a time trial or a review that failed on screen (what it sent did not get through): the
 *  same run as the server has it, finished when that had arrived after all, never a new one in its place.
 *  A trial's clock keeps its first start, also when the server never heard of it (PlayLayer
 *  beginOnServer). */
export async function reopenRun(
  played: Extract<Opened, { kind: "run" }>,
  request: PlayRequest
): Opening {
  const r = await actionResumeRun({ runId: played.view.id });
  if (!r.ok) return r.gone ? openActivity(request) : { error: r.error, limit: r.limit };
  let view: RunView = r.value;
  if (view.trial?.waiting) {
    const { waiting: _, ...trial } = view.trial;
    view = { ...view, trial, startedAt: played.view.startedAt };
  }
  return { kind: "run", view, seed: played.seed, chances: 0, offset: clockOffset(view) };
}

/** Reopens the activity this tab had open before a reload (resume.ts), straight onto its question:
 *  a run as the server has it (a finished one shows its ending, once), today's challenge as it
 *  stands, a strategy quiz where the account has it. Only a run that is not this student's (or not there)
 *  and a challenge already answered are `gone`. Anything else (no connection, a refusal from a
 *  database hiccup) is asked once more and then `keep`: the student lands on the portal and the next
 *  load tries again. Never throws. */
export async function reopenActivity(kept: Kept): Opening {
  const gone = { error: "", gone: true } as const;
  const keep = { error: "", keep: true } as const;
  const { reopen, request } = kept;
  if (reopen.kind === "local") {
    if (request.kind !== "strategy") return gone;
    const { key } = reopen;
    const { questions } = request;
    // there already when a tab is reopened; asked for here, it stays out of the portal's first code
    const { loadLocal, saveLocal } = await import("./resume");
    // it may have gone on on another device since: what the account has stands, not what this tab last showed
    const left = await readLeft(request.skillId, questions);
    if (left) saveLocal(key, { answers: {}, index: 0 });
    // finished there: this tab's old answers do not come back
    else if (Object.keys(loadLocal(key).answers).length) return gone;
    return { kind: "local", questions, title: request.skill, key, left };
  }
  for (let tries = 0; tries < 2; tries++) {
    try {
      if (reopen.kind === "run") {
        const r = await actionResumeRun({ runId: reopen.runId });
        if (r.ok) {
          const view = r.value;
          // the last free answer's feedback was up: back on it. Otherwise there is nothing to go on with
          if (view.usedUp && !keptFeedback(view.id)) return { error: view.usedUp, limit: true };
          return { kind: "run", view, seed: reopen.seed, chances: 0, offset: clockOffset(view) };
        }
        if (r.gone) return gone;
      } else {
        if (request.kind !== "challenge") return gone;
        const r = await openActivity(request);
        if (!("error" in r)) return r;
        if (r.done) return gone;
      }
    } catch {
      // no connection: asked once more below
    }
  }
  return keep;
}
