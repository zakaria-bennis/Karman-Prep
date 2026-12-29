/*
 * What the characters' challenges ask for and nothing else on the portal counts: time trials, Daily 10s in a row, a
 * whole Daily 10 right, the longest run in Endless mode, missed questions answered again, and days at the top multiplier. Pure;
 * the runs, their answers and the multiplier are what the portal reads anyway (student-rows.ts).
 */
import { TASK_QUESTIONS, answeredIn } from "@/lib/student/streak";

export type ChallengeCounts = {
  /** Time trials finished with something in them, as the streak counts them. */
  trials: number;
  /** The most days in a row with a finished Daily 10. The week's okay day does not fill a gap. */
  dailyRow: number;
  /** Daily 10s with every question right. */
  perfect: number;
  /** The most right answers in a row inside one endless run. */
  endlessRow: number;
  /** Different missed questions answered again in a review. */
  lookedBack: number;
  /** The most days in a row the coin multiplier stood at its top. */
  heldTop: number;
};
export const NO_COUNTS: ChallengeCounts = {
  trials: 0,
  dailyRow: 0,
  perfect: 0,
  endlessRow: 0,
  lookedBack: 0,
  heldTop: 0,
};

/** A Daily 10 has ten questions; a Free plan's last one can be shorter, and is no perfect ten. */
const TEN = 10;
const DAY_MS = 86_400_000;

export type ChallengeRun = {
  id: string;
  kind: string;
  scope: string | null;
  run_key: string;
  completed_at: string | null;
  right: number | null;
  total: number | null;
  /** A time trial's round, with how many of its questions were answered. */
  trial?: { answered?: number } | null;
};
/** An answer as the portal reads it (SkillAnswer in src/lib/student/skill-levels-server.ts). */
export type RunAnswer = {
  sessionId: string;
  ordinal?: number;
  correct: boolean;
  questionId?: string;
};

export function longestRow(days: Iterable<string>): number {
  let best = 0;
  let row = 0;
  let last = NaN;
  for (const at of [...new Set(days)].sort().map((d) => Date.parse(`${d}T00:00:00Z`))) {
    row = at - last === DAY_MS ? row + 1 : 1;
    best = Math.max(best, row);
    last = at;
  }
  return best;
}

export function longestRight(answers: readonly RunAnswer[]): number {
  const inOrder = [...answers].sort(
    (a, b) => a.sessionId.localeCompare(b.sessionId) || (a.ordinal ?? 0) - (b.ordinal ?? 0)
  );
  let best = 0;
  let row = 0;
  let run = "";
  for (const a of inOrder) {
    if (a.sessionId !== run) row = 0;
    run = a.sessionId;
    row = a.correct ? row + 1 : 0;
    best = Math.max(best, row);
  }
  return best;
}

export function countsOf(
  runs: readonly ChallengeRun[],
  answers: readonly RunAnswer[],
  heldTop: number
): ChallengeCounts {
  const daily = runs.filter((r) => r.kind === "daily-ten" && r.completed_at);
  // an answer counts as soon as it is given: the run may still be open
  const within = (scope: string) => {
    const ids = new Set(runs.filter((r) => r.scope?.startsWith(scope)).map((r) => r.id));
    return answers.filter((a) => ids.has(a.sessionId));
  };
  return {
    trials: runs.filter(
      (r) => r.kind === "time-trial" && r.completed_at && answeredIn(r) >= TASK_QUESTIONS
    ).length,
    dailyRow: longestRow(
      daily.flatMap((r) => /^daily-ten:(\d{4}-\d{2}-\d{2})$/.exec(r.run_key)?.[1] ?? [])
    ),
    perfect: daily.filter((r) => (r.total ?? 0) >= TEN && r.right === r.total).length,
    endlessRow: longestRight(within("endless:")),
    lookedBack: new Set(within("review:").map((a) => a.questionId)).size,
    heldTop,
  };
}
