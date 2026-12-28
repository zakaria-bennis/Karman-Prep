/*
 * A student's predicted score, from the exams they finished: one rule for the student's own Progress
 * page (load.ts, progress.ts) and their teacher's class page (src/lib/school/roster.ts), so the two
 * never show two scores for one student.
 *
 *   scoredExams   every finished exam that gave a score: full-length exams, and older tests and
 *                 diagnostics
 *   examDays      the same, oldest first, one a day (the later one stands)
 *   predictionOf  none before two exams, then the latest; and the points since the first
 */
import type { Exam } from "@/app/dashboard/student/_portal/progressData";
import { centralDay } from "@/lib/dates/test-day";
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

/** The kinds of quiz run that can carry a predicted score. */
export const SCORED_KINDS = ["full-test", "diagnostic"];

export interface ScoreRows {
  /** Finished quiz runs of any kind. */
  runs: readonly {
    kind: string;
    completed_at: string;
    /** How many were asked and right, and the predicted score, where its kind gives one. */
    total: number | null;
    right: number | null;
    predicted: { total: number; reading: number; math: number } | null;
  }[];
  /** Finished sittings of the full-length exams. */
  sittings: readonly {
    id: string;
    completed_at: string;
    form: number;
    result: ExamResult | null;
  }[];
  diagnostics: readonly { taken_at: string; score_range_low: number; score_range_high: number }[];
}

export function scoredExams(
  { runs, sittings, diagnostics }: ScoreRows,
  /** Sittings whose answers are counted one by one, so not as a total here (progress-counted.ts). */
  answered: ReadonlySet<string> = new Set(),
  where = "portal"
): ScoredExam[] {
  // A diagnostic taken as a quiz run also writes a diagnostic_results row at the same moment; keep only
  // the run, which has the real section scores (the old row has only a score range).
  const diagnosticRuns = new Set(
    runs.filter((r) => r.kind === "diagnostic").map((r) => Date.parse(r.completed_at))
  );
  return [
    ...runs
      .filter((r) => SCORED_KINDS.includes(r.kind) && r.predicted)
      .map((r) => ({
        at: r.completed_at,
        total: r.predicted!.total,
        rw: r.predicted!.reading,
        math: r.predicted!.math,
        right: r.right ?? undefined,
        asked: r.total ?? undefined,
      })),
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
    ...diagnostics
      .filter((d) => !diagnosticRuns.has(Date.parse(d.taken_at)))
      .map((d) => ({
        at: d.taken_at,
        total: predictedFromRange(d.score_range_low, d.score_range_high),
      })),
  ];
}

/** Oldest first, up to today, one a Central day: of two on one day the later one stands. */
export function examDays<T extends { at: string }>(exams: readonly T[], nowMs: number): T[] {
  const today = centralDay(nowMs);
  const by = new Map<string, T>();
  for (const e of [...exams].sort((a, b) => Date.parse(a.at) - Date.parse(b.at))) {
    const day = centralDay(Date.parse(e.at));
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
