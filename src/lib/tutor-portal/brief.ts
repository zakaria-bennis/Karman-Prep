// The tutor's brief, as pictures rather than paragraphs (founder, 2026-11-30: "what that cohort or
// one-on-one student struggled on the most; their score and whatnot on their most recent
// full-length exam; just what they're struggling on... in easy-to-understand formats").
// Pure, so it is unit-tested (brief.test.ts):
//   examGlance   the latest full-length exam: total, the two sections, the change, the skills that
//                cost the most points, and where the student ran slow
//   missedSkills the skills missed most since the last session, flagged questions counted
//   classMissed  the same for a whole class, counting how many students missed each skill
//   spread       a class's latest exam totals, low to high, with the middle one
//   Plan         "Teach today": the tutor's own ordered list, started from the brief
import type { ExamResult } from "@/lib/exams/result";
import type { BriefAnswer, Focus } from "./rules";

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

export interface MissedSkill {
  skill: string;
  missed: number;
  all: number;
  /** Of the misses, how many the student flagged for the tutor. */
  flagged: number;
}

/** Skills with a miss since `from` (a day index), the most missed first, `max` at most. */
export function missedSkills(
  answers: readonly BriefAnswer[],
  from: number,
  max = 6
): MissedSkill[] {
  const by = new Map<string, MissedSkill>();
  for (const a of answers) {
    if (a.day < from) continue;
    const s = by.get(a.skill) ?? { skill: a.skill, missed: 0, all: 0, flagged: 0 };
    s.all++;
    if (!a.right) s.missed++;
    if (!a.right && a.flagged) s.flagged++;
    by.set(a.skill, s);
  }
  return [...by.values()]
    .filter((s) => s.missed > 0)
    .sort(
      (a, b) => b.missed - a.missed || b.flagged - a.flagged || b.missed / b.all - a.missed / a.all
    )
    .slice(0, max);
}

export interface ClassSkill {
  skill: string;
  /** Students who missed it at least once. */
  students: number;
  missed: number;
  all: number;
}

/** Across a class: each student's misses since `from`, the skill most students missed first. */
export function classMissed(
  byStudent: readonly (readonly BriefAnswer[])[],
  from: number,
  max = 6
): ClassSkill[] {
  const by = new Map<string, ClassSkill>();
  for (const answers of byStudent)
    for (const m of missedSkills(answers, from, Infinity)) {
      const s = by.get(m.skill) ?? { skill: m.skill, students: 0, missed: 0, all: 0 };
      s.students++;
      s.missed += m.missed;
      s.all += m.all;
      by.set(m.skill, s);
    }
  return [...by.values()]
    .sort((a, b) => b.students - a.students || b.missed - a.missed)
    .slice(0, max);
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
// Teach today: the tutor's plan

export interface PlanItem {
  skill: string;
  why: string;
  /** Marked covered during the session; the status names the covered ones. */
  covered: boolean;
}

/** The most items a plan keeps: an hour holds about this many skills. */
export const PLAN_MAX = 5;

/** The plan to show: the tutor's saved one when it exists, else the brief's own three. */
export function startPlan(saved: readonly PlanItem[] | null, focus: readonly Focus[]): PlanItem[] {
  if (saved && saved.length > 0) return saved.slice(0, PLAN_MAX);
  return focus.slice(0, PLAN_MAX).map((f) => ({ skill: f.skill, why: f.why, covered: false }));
}

/** Moves item `i` up (-1) or down (+1); out of range leaves the plan as it is. */
export function movePlan(plan: readonly PlanItem[], i: number, by: -1 | 1): PlanItem[] {
  const j = i + by;
  if (i < 0 || j < 0 || i >= plan.length || j >= plan.length) return [...plan];
  const out = [...plan];
  [out[i], out[j]] = [out[j], out[i]];
  return out;
}

/** Adds a skill at the end, unless it is already there or the plan is full. */
export function addToPlan(plan: readonly PlanItem[], skill: string, why: string): PlanItem[] {
  if (plan.length >= PLAN_MAX || plan.some((p) => p.skill === skill)) return [...plan];
  return [...plan, { skill, why, covered: false }];
}
