/*
 * A student's predicted score, from the exams they finished: one rule for the student's own Progress
 * page (load.ts, progress.ts) and their teacher's class page (src/lib/school/roster.ts), so the two
 * never show two scores for one student.
 *
 *   scoredExams   every finished full-length exam that gave a score, the older tests too. Never the
 *                 level check: its 22 questions are not an exam (founder, 2026-11-15: "a predicted
 *                 score needs at least two full-length exams")
 *   levelCheckScores  the level check's own estimate, which only the study plan starts from
 *   examDays      the same, oldest first, one a day (the later one stands)
 *   predictionOf  none before two exams, then the latest; and the points since the first
 */
import type { Exam } from "@/app/dashboard/student/_portal/progressData";
import { dayKey } from "@/lib/student/streak";
import { mendedOf } from "@/lib/exams/held";
import type { ExamResult } from "@/lib/exams/result";
import { scoredResult } from "@/lib/exams/scored-result";
import { predictedFromRange } from "@/lib/student/progress";

export interface ScoredExam {
  at: string;
  total: number;
  rw?: number;
  math?: number;
  right?: number;
  asked?: number;
  /** Its number in exam_forms, for an exam taken from the forms. */
  form?: number;
  mended?: Exam["mended"];
}

/** The quiz run that was a full-length test, before the exams had their own table. */
export const OLDER_TEST = "full-test";
const LEVEL_CHECK = "diagnostic";

export interface ScoreRows {
  /** Finished quiz runs of any kind. */
  runs: readonly {
    kind: string;
    completed_at: string;
    /** The predicted score, where its kind gives one. Its answers are counted one by one. */
    predicted: { total: number; reading: number; math: number } | null;
  }[];
  /** Finished sittings of the full-length exams. */
  sittings: readonly {
    id: string;
    completed_at: string;
    form: number;
    result: ExamResult | null;
  }[];
}

/** A level check's estimate as kept under the account: a range, read as its middle. */
export type LevelCheckRow = {
  taken_at: string;
  score_range_low: number;
  score_range_high: number;
};

const runScores = (runs: ScoreRows["runs"], kind: string): ScoredExam[] =>
  runs
    .filter((r) => r.kind === kind && r.predicted)
    .map((r) => ({
      at: r.completed_at,
      total: r.predicted!.total,
      rw: r.predicted!.reading,
      math: r.predicted!.math,
    }));

export function scoredExams(
  { runs, sittings }: ScoreRows,
  /** Sittings whose answers are counted one by one, so not as a total here (progress-counted.ts). */
  answered: ReadonlySet<string> = new Set(),
  where = "portal"
): ScoredExam[] {
  return [
    ...runScores(runs, OLDER_TEST),
    // a result missing a section reads as not yet scored, never a failed page (scored-result.ts)
    ...sittings.flatMap((x) => {
      const r = scoredResult(x.result, { form: x.form, at: x.completed_at, where });
      if (!r) return [];
      return [
        {
          at: x.completed_at,
          total: r.total,
          rw: r.reading.score,
          math: r.math.score,
          ...(answered.has(x.id)
            ? {}
            : { right: r.reading.right + r.math.right, asked: r.reading.scored + r.math.scored }),
          form: x.form,
          mended: mendedOf(r.held),
        },
      ];
    }),
  ];
}

/** The level checks' estimates. One taken as a quiz run also writes its range under the account at the
 *  same moment: only the run is kept, which has the section scores. */
export function levelCheckScores(
  runs: ScoreRows["runs"],
  ranges: readonly LevelCheckRow[]
): ScoredExam[] {
  const taken = new Set(
    runs.filter((r) => r.kind === LEVEL_CHECK).map((r) => Date.parse(r.completed_at))
  );
  return [
    ...runScores(runs, LEVEL_CHECK),
    ...ranges
      .filter((d) => !taken.has(Date.parse(d.taken_at)))
      .map((d) => ({
        at: d.taken_at,
        total: predictedFromRange(d.score_range_low, d.score_range_high),
      })),
  ];
}

/** Oldest first, up to today, one a day: of two on one day the later one stands. A Central day, so every portal
 *  gives a student one prediction; the student's own (`zone`) for the days of their Progress. */
export function examDays<T extends { at: string }>(
  exams: readonly T[],
  nowMs: number,
  zone?: string
): T[] {
  const today = dayKey(nowMs, zone);
  const by = new Map<string, T>();
  for (const e of [...exams].sort((a, b) => Date.parse(a.at) - Date.parse(b.at))) {
    const day = dayKey(e.at, zone);
    if (day <= today) by.set(day, e);
  }
  return [...by.values()];
}

export interface Prediction {
  /** Exams that count, one a day. */
  taken: number;
  /** The latest exam's score, once two are taken; null until then. */
  now: number | null;
  /** The first exam's score, beside it. */
  first: number | null;
}

export function predictionOf(
  exams: readonly { at: string; total: number }[],
  nowMs: number
): Prediction {
  const days = examDays(exams, nowMs);
  const scored = days.length >= 2;
  return {
    taken: days.length,
    now: scored ? days[days.length - 1].total : null,
    first: scored ? days[0].total : null,
  };
}
