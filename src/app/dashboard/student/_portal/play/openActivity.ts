// Opening an activity: the start action a play request calls, and what it gives the layer. Apart from
// the layer (PlayLayer.tsx, loaded on demand) so a Start press calls it at once, while the layer's
// code may still be loading (sub-second starts, 2026-12-04).
import {
  actionChallengeToday,
  actionStartEndless,
  actionStartReview,
  actionStartSkillSet,
  actionStartTrial,
  type ChallengeToday,
} from "@/app/learn/play-actions";
import { actionResumeRun } from "@/app/learn/quiz-run-actions";
import type { RunView } from "@/lib/assembler/run-types";
import { actionStartReviewSet } from "@/lib/portal/review-set-actions";
import { takeDailyMix } from "./dailyMix";
import type { LocalQuestion } from "./LocalPlay";
import type { Kept } from "./resume";
import type { PlayRequest } from "./usePlay";

export type Opened =
  /** `chances`: second chances held (a skill set's), read after the run is on screen. */
  | { kind: "run"; view: RunView; seed: string; chances: number }
  | { kind: "challenge"; today: ChallengeToday }
  /** `key`: where its answers and place are kept for this tab (resume.ts); none for a made-up play. */
  | { kind: "local"; questions: LocalQuestion[]; title: string; seed?: string; key?: string };

/** `gone`: an activity reopened after a reload that is finished or no longer there; the layer closes
 *  without a word, since the student is not in it any more. */
export type Failed = { error: string; limit?: boolean; done?: boolean; gone?: boolean };

export type Opening = Promise<Opened | Failed>;

const timeZone = () => Intl.DateTimeFormat().resolvedOptions().timeZone;

/** Calls the request's start action. A skill set's second chances are not asked here: actions run
 *  one at a time, so asking with the start kept the first question waiting a whole round trip more;
 *  the layer asks once the run is on screen. */
export async function openActivity(
  request: PlayRequest,
  /** The signed-in Clerk id the Daily 10 read is kept under (play/dailyMix.ts). */
  who?: string | null
): Opening {
  const fail = (r: { error: string; limit?: boolean }) => ({ error: r.error, limit: r.limit });
  const run = async (
    start: Promise<
      | { ok: true; value: { view: RunView; seed: string } }
      | { ok: false; error: string; limit?: boolean }
    >
  ): Opening => {
    const r = await start;
    if (!r.ok) return fail(r);
    return { kind: "run", view: r.value.view, seed: r.value.seed, chances: 0 };
  };
  switch (request.kind) {
    case "set":
      return run(actionStartSkillSet({ skillId: request.skillId }));
    case "daily":
      // the start page's read of today's ten, when it made one (dailyMix.ts)
      return run(takeDailyMix(timeZone(), who));
    case "endless":
      return run(actionStartEndless({ scope: request.scope }));
    case "review":
      if (request.setId) return run(actionStartReviewSet({ setId: request.setId }));
      return run(actionStartReview({ skillId: request.skillId, questionIds: request.questionIds }));
    case "trial":
      return run(actionStartTrial({ scope: request.scope }));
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
    case "strategy":
      return {
        kind: "local",
        questions: request.questions,
        title: request.skill,
        key: Math.random().toString(16).slice(2, 10).padEnd(8, "0"),
      };
    case "demo":
      return { kind: "local", questions: request.questions, title: request.title };
  }
}

/** Reopens the activity this tab had open before a reload (resume.ts), straight onto its question:
 *  a run as the server has it, today's challenge as it stands, a local play from its kept answers.
 *  A run that is finished, or not this student's, is `gone`. A failure to reach the server throws,
 *  so the layer says so and tries again, and the activity stays kept. */
export async function reopenActivity(kept: Kept): Opening {
  const gone = { error: "", gone: true } as const;
  const { reopen, request } = kept;
  if (reopen.kind === "run") {
    const r = await actionResumeRun({ runId: reopen.runId });
    if (!r.ok || r.value.completedAt) return gone;
    return { kind: "run", view: r.value, seed: reopen.seed, chances: 0 };
  }
  if (reopen.kind === "local") {
    if (request.kind !== "strategy") return gone;
    return { kind: "local", questions: request.questions, title: request.skill, key: reopen.key };
  }
  if (request.kind !== "challenge") return gone;
  const r = await openActivity(request);
  return "error" in r ? gone : r;
}
