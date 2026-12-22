// The tutor's brief, as pictures rather than paragraphs (founder, 2026-11-30: "what that cohort or
// one-on-one student struggled on the most; their score and whatnot on their most recent
// full-length exam; just what they're struggling on... in easy-to-understand formats").
// What to teach, and why, is ./findings.ts. Pure, so it is unit-tested (brief.test.ts):
//   examGlance   the latest full-length exam: total, the two sections, the change, the skills that
//                cost the most points, and where the student ran slow
//   spread       a class's latest exam totals, low to high, with the middle one
//   Plan         "Next lesson": the tutor's own ordered list, started from the brief
import type { ExamResult } from "@/lib/exams/result";
import type { Focus } from "./rules";

export interface ExamGlance {
  at: string;
  total: number;
  /** Points up or down on the exam before; null on a first exam. */
  change: number | null;
  reading: { score: number; change: number | null };
  math: { score: number; change: number | null };
  /** The skills whose misses cost the most points, most first, four at most. */
  costly: { name: string; points: number; missed: number; total: number }[];
  /** Questions that ran far over their expected time, of all answered. */
  slow: { count: number; of: number; domains: { name: string; slow: number; total: number }[] };
}

export function examGlance(
  latest: { at: string; result: ExamResult },
  before: ExamResult | null
): ExamGlance {
  const r = latest.result;
  const marks = r.pacing?.modules.flatMap((m) => m.marks) ?? [];
  const diff = (now: number, then: number | undefined) =>
    then === undefined ? null : Math.round(now - then);
  return {
    at: latest.at,
    total: r.total,
    change: r.improvement ?? (before ? r.total - before.total : null),
    reading: { score: r.reading.score, change: diff(r.reading.score, before?.reading.score) },
    math: { score: r.math.score, change: diff(r.math.score, before?.math.score) },
    costly: (r.reinforce ?? [])
      .filter((s) => s.points > 0)
      .slice(0, 4)
      .map((s) => ({ name: s.name, points: s.points, missed: s.missed, total: s.total })),
    slow: {
      count: marks.filter((m) => m === "slow").length,
      of: marks.filter((m) => m !== "blank").length,
      domains: (r.pacing?.domains ?? []).slice(0, 2),
    },
  };
}

/** A class's latest exam totals, low to high, and the middle one. Null with none yet. */
export function spread(
  totals: readonly { name: string; total: number }[]
): { low: number; mid: number; high: number; each: { name: string; total: number }[] } | null {
  if (totals.length === 0) return null;
  const each = [...totals].sort((a, b) => a.total - b.total);
  const n = each.length;
  const mid =
    n % 2 ? each[(n - 1) / 2].total : Math.round((each[n / 2 - 1].total + each[n / 2].total) / 2);
  return { low: each[0].total, mid, high: each[n - 1].total, each };
}

// ---------------------------------------------------------------------------------------------
// Next lesson: the tutor's plan

export interface PlanItem {
  skill: string;
  why: string;
  /** Marked covered during the session; the status names the covered ones. */
  covered: boolean;
}

/** The most skills still to teach at once: an hour holds about this many. */
export const PLAN_MAX = 5;
/** The most a plan keeps, those covered since the last status among them. */
export const PLAN_KEEP = 12;

/** Skills in the plan still to be taught. */
export const toTeach = (plan: readonly PlanItem[]) => plan.filter((p) => !p.covered);

/** The plan to show: the tutor's saved one when it exists, else the brief's own three. With everything on
 *  it covered, the next three are lined up after it. */
export function startPlan(saved: readonly PlanItem[] | null, focus: readonly Focus[]): PlanItem[] {
  const kept = (saved ?? []).slice(0, PLAN_KEEP);
  if (toTeach(kept).length > 0) return kept;
  return [
    ...kept,
    ...focus
      .filter((f) => !kept.some((p) => p.skill === f.skill))
      .slice(0, PLAN_MAX)
      .map((f) => ({ skill: f.skill, why: f.why, covered: false })),
  ];
}

/** Adds a skill at the end, unless it is already there to teach or the lesson is full. One covered before
 *  is taught again; the oldest covered one makes room. */
export function addToPlan(plan: readonly PlanItem[], skill: string, why: string): PlanItem[] {
  const left = toTeach(plan);
  if (left.length >= PLAN_MAX || left.some((p) => p.skill === skill)) return [...plan];
  const rest = plan.filter((p) => p.skill !== skill);
  const over = rest.length >= PLAN_KEEP ? rest.findIndex((p) => p.covered) : -1;
  return [...rest.filter((_, i) => i !== over), { skill, why, covered: false }];
}
