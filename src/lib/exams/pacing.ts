/*
 * Pacing in the exam debrief (founder, 2026-11-22 round 2): each question marked too fast, on pace or too
 * slow against the time a question of its kind takes. Expected time is per skill and longer for
 * harder questions. It starts from the seeds below (a module's average is 71 seconds a question in Reading
 * and Writing and 95 in Math) and is learned from real students: once 30 answers on a skill and difficulty
 * band are in, their median replaces the seed (exam_pace_norms, written after each finished exam). Pure.
 */
import { skill72 } from "@/lib/skills/ids72";
import type { ModuleKey } from "./plan";

/** Seconds a middle-difficulty question takes, by domain, then by skill where it differs. */
const DOMAIN_SECONDS: Record<string, number> = {
  "Information and Ideas": 85,
  "Craft and Structure": 70,
  "Expression of Ideas": 60,
  "Standard English Conventions": 45,
  Algebra: 75,
  "Advanced Math": 95,
  "Problem-Solving and Data Analysis": 95,
  "Geometry and Trigonometry": 100,
};
const SKILL_SECONDS: Record<string, number> = {
  "rw-precise-word-choice": 50,
  "rw-advanced-vocabulary": 50,
  "rw-meaning-in-context": 55,
  "rw-comparing-two-texts": 100,
  "rw-responding-across-texts": 100,
  "rw-reading-tables": 95,
  "rw-reading-graphs": 95,
  "m-solving-linear-equations": 60,
  "m-percentages": 80,
  "m-ratios-and-proportions": 80,
  "m-units-and-conversions": 80,
  // reading one number off a model, or one value off a graph, is quicker than its domain's average
  "m-meaning-linear": 60,
  "m-meaning-nonlinear": 70,
  "m-function-graphs": 70,
  "m-rearranging-formulas": 75,
  "m-absolute-value": 80,
};

export type Band = "easy" | "medium" | "hard";
export const bandOf = (difficulty: number): Band =>
  difficulty <= 2 ? "easy" : difficulty <= 5 ? "medium" : "hard";
const BAND_FACTOR: Record<Band, number> = { easy: 0.75, medium: 1, hard: 1.35 };

/** Learned medians by `${skillId}|${band}`. */
export type PaceNorms = ReadonlyMap<string, number>;
export const NORM_MIN_ANSWERS = 30;

/** How far what is learned may move the time a question should take. Students who click through an exam pull the
 *  median down to a few seconds, and a student who was quick then read "too slow" on every question. */
const LEARNED_LEAST = 0.5;
const LEARNED_MOST = 2;

export function expectedSeconds(
  skillId: string | null,
  difficulty: number,
  norms: PaceNorms
): number {
  const band = bandOf(difficulty);
  const learned = skillId ? norms.get(`${skillId}|${band}`) : undefined;
  const base =
    (skillId && SKILL_SECONDS[skillId]) ||
    (skillId && DOMAIN_SECONDS[skill72(skillId)?.domain ?? ""]) ||
    80;
  const seed = Math.round(base * BAND_FACTOR[band]);
  if (!learned) return seed;
  return Math.round(Math.min(seed * LEARNED_MOST, Math.max(seed * LEARNED_LEAST, learned)));
}

export type Mark = "fast" | "pace" | "slow" | "blank";

export function markOf(seconds: number, expected: number, answered: boolean): Mark {
  if (!answered) return "blank";
  if (seconds < expected * 0.4) return "fast";
  if (seconds > expected * 1.6) return "slow";
  return "pace";
}

export type PacedAnswer = {
  module: ModuleKey;
  skill72: string | null;
  difficulty: number;
  seconds: number;
  answered: boolean;
  /** The question's domain, by name ("Advanced Math"). */
  domain?: string;
};

export type Pacing = {
  modules: { key: ModuleKey; marks: Mark[] }[];
  /** The three questions furthest over their expected time. */
  slowest: {
    module: ModuleKey;
    number: number;
    seconds: number;
    expected: number;
    skill: string;
  }[];
  /** The three domains where the most questions ran too slow, the worst first (founder, 2026-11-28).
   *  Missing on results stored before this was kept. */
  domains?: { name: string; slow: number; total: number }[];
};

export function buildPacing(answers: readonly PacedAnswer[], norms: PaceNorms): Pacing {
  const modules: Pacing["modules"] = [];
  const over: (Pacing["slowest"][number] & { ratio: number })[] = [];
  const byDomain = new Map<string, { slow: number; total: number }>();
  for (const key of ["rw1", "rw2", "m1", "m2"] as const) {
    const inModule = answers.filter((a) => a.module === key);
    if (!inModule.length) continue;
    modules.push({
      key,
      marks: inModule.map((a, i) => {
        const expected = expectedSeconds(a.skill72, a.difficulty, norms);
        const mark = markOf(a.seconds, expected, a.answered);
        if (a.domain) {
          const d = byDomain.get(a.domain) ?? { slow: 0, total: 0 };
          byDomain.set(a.domain, { slow: d.slow + Number(mark === "slow"), total: d.total + 1 });
        }
        if (mark === "slow")
          over.push({
            module: key,
            number: i + 1,
            seconds: a.seconds,
            expected,
            skill: (a.skill72 && skill72(a.skill72)?.name) || "A question",
            ratio: a.seconds / expected,
          });
        return mark;
      }),
    });
  }
  const slowest = over
    .sort((a, b) => b.ratio - a.ratio)
    .slice(0, 3)
    .map(({ ratio: _ratio, ...rest }) => rest);
  const domains = [...byDomain]
    .map(([name, d]) => ({ name, ...d }))
    .filter((d) => d.slow > 0)
    .sort((a, b) => b.slow / b.total - a.slow / a.total || b.slow - a.slow)
    .slice(0, 3);
  return { modules, slowest, domains };
}

/** Median of a list (for learning norms). */
export function median(values: readonly number[]): number {
  const sorted = [...values].sort((a, b) => a - b);
  const mid = Math.floor(sorted.length / 2);
  return sorted.length % 2 ? sorted[mid] : Math.round((sorted[mid - 1] + sorted[mid]) / 2);
}
