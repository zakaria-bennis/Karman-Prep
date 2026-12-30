/*
 * Reinforce (founder, 2026-11-22 round 2): after an exam, the skills that cost the most points. The word
 * is "Reinforce", never "Fix it". Pure.
 *
 * What a miss cost (founder, 2026-12-18: "make sure you can actually make these calculations properly"):
 * a section's misses together cost exactly its gap to 800, because with every answer right the section
 * scores 800. Each miss gets its fair share of that gap: the misses are turned right one after another,
 * the section is re-scored after each (the same maximum-likelihood estimate as the real score,
 * unrounded), and a miss is charged the rise it brought, averaged over many orders of turning them
 * right. A question the scoring leans on more moves the score more, so it costs more; the costs add
 * up per skill (the Library's list).
 *
 * The SAT moves in tens, so a skill never costs 21 or 33 points (founder, 2026-12-25). Each section's gap to
 * 800 is shared out in tens (inTens), and the skills of a section add up to exactly that gap. What ranks skills
 * behind the scenes reads the exact cost.
 *
 * The method before this one turned each miss right alone. Near the bottom of the scale that says
 * nothing: one right answer among forty wrong ones does not move the score, so a blank exam read as
 * the same 60 points for every Math skill, six misses or one, and another gave two misses 334 points.
 */
import { pCorrect, THETA_MAX, THETA_MIN } from "@/lib/sat-engine/irt";
import { paramsOf } from "@/lib/sat-engine/params";
import { clampScale, rawScale } from "@/lib/sat-engine/scale";
import { currentSkillId, skill72 } from "@/lib/skills/ids72";
import type { ExamSection } from "./plan";

export type ScoredAnswer = {
  section: ExamSection;
  item: Parameters<typeof paramsOf>[0];
  correct: boolean;
  trial: boolean;
  /** The question's skill among the skills, when tagged. */
  skill72: string | null;
};

export type ReinforceSkill = {
  skillId: string;
  name: string;
  /** Scale points the misses in this skill cost, in tens: the number people see. 0 only near 800, with fewer tens lost
   *  than skills missed. */
  points: number;
  /** The same cost before it is shared out in tens, to rank by. Results saved before 2026-12-25 have none. */
  exact?: number;
  missed: number;
  total: number;
};

/** The ability grid the section is re-scored on: 201 steps, as the real score's first pass. */
const STEPS = 200;
const THETAS = Array.from(
  { length: STEPS + 1 },
  (_, k) => THETA_MIN + ((THETA_MAX - THETA_MIN) * k) / STEPS
);
/** Orders the misses are turned right in. Each is also run backwards, which steadies the average. */
const ORDERS = 64;

/** A small seeded generator, so the same exam always gives the same numbers. */
function seeded(seed: number): () => number {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

/** The unrounded section score at the likeliest ability, from the log-likelihood on the grid. */
function scoreOf(section: ExamSection, log: Float64Array): number {
  let k = 0;
  for (let i = 1; i <= STEPS; i++) if (log[i] > log[k]) k = i;
  let theta = THETAS[k];
  // between grid steps, the top of the parabola through the peak and its two neighbours
  if (k > 0 && k < STEPS) {
    const bend = log[k - 1] - 2 * log[k] + log[k + 1];
    if (bend < 0)
      theta += (((log[k - 1] - log[k + 1]) / (2 * bend)) * (THETA_MAX - THETA_MIN)) / STEPS;
  }
  return clampScale(rawScale(section, theta));
}

/** How many scale points each scored miss cost, in answer order (0 for right answers and trial questions). */
export function missCosts(
  answers: readonly ScoredAnswer[],
  /** The section scores given, when known. One lower than the answers alone make it (the easier second
   *  module, src/lib/sat-engine/scoring.ts) has a wider gap to 800, and every miss carries its share. */
  scores?: Record<ExamSection, number>
): number[] {
  const costs = answers.map(() => 0);
  for (const section of ["reading", "math"] as const) {
    const indexes = answers.flatMap((a, i) => (a.section === section && !a.trial ? [i] : []));
    const misses = indexes.filter((i) => !answers[i].correct);
    if (!misses.length) continue;
    // the log-likelihood of the answers as given, and what turning each miss right adds to it
    const base = new Float64Array(STEPS + 1);
    const turn = new Map<number, Float64Array>();
    for (const i of indexes) {
      const params = paramsOf(answers[i].item);
      const gain = new Float64Array(STEPS + 1);
      for (let k = 0; k <= STEPS; k++) {
        const p = Math.min(1 - 1e-12, Math.max(1e-12, pCorrect(params, THETAS[k])));
        base[k] += answers[i].correct ? Math.log(p) : Math.log(1 - p);
        gain[k] = Math.log(p) - Math.log(1 - p);
      }
      if (!answers[i].correct) turn.set(i, gain);
    }
    const start = scoreOf(section, base);
    const random = seeded(misses.length * 1000 + indexes.length);
    const order = [...misses];
    const log = new Float64Array(STEPS + 1);
    const walk = () => {
      log.set(base);
      let before = start;
      for (const i of order) {
        const gain = turn.get(i)!;
        for (let k = 0; k <= STEPS; k++) log[k] += gain[k];
        const after = scoreOf(section, log);
        costs[i] += after - before;
        before = after;
      }
    };
    for (let n = 0; n < ORDERS; n++) {
      for (let i = order.length - 1; i > 0; i--) {
        const j = Math.floor(random() * (i + 1));
        [order[i], order[j]] = [order[j], order[i]];
      }
      walk();
      order.reverse();
      walk();
    }
    // more than rounding apart, so the score was brought down
    const lowered = scores && start < 800 && start - scores[section] > 5.5;
    const wider = lowered ? (800 - scores[section]) / (800 - start) : 1;
    for (const i of misses) costs[i] = Math.max(0, (costs[i] / (ORDERS * 2)) * wider);
  }
  return costs;
}

/** The exact cost to rank a skill by; an older saved result kept it in `points`. */
export const exactCost = (s: Pick<ReinforceSkill, "points" | "exact">) => s.exact ?? s.points;

/**
 * The skills with their points in tens, the costliest first. Each section's gap (800 less its score, always a
 * ten itself) is dealt out, one ten to each skill and the rest by largest remainder, so the skills add up to it
 * and a costlier skill never shows fewer points. A gap the skills do not explain, from misses with no skill, stays out of them.
 */
export function inTens(
  skills: readonly ReinforceSkill[],
  scores: Record<ExamSection, number>
): ReinforceSkill[] {
  const points = new Map<string, number>();
  for (const section of ["reading", "math"] as const) {
    const mine = skills.filter(
      (s) => (skill72(s.skillId)?.section === "Math" ? "math" : "reading") === section
    );
    const sum = mine.reduce((n, s) => n + exactCost(s), 0);
    if (sum <= 0) continue;
    const gap = 800 - scores[section];
    const other = gap - sum >= 10 ? gap - sum : 0;
    // a missed question nearly always costs a ten or more (founder, 2026-12-25; scripts/sat-engine/bluebook), so
    // each skill has one ten first when there are enough; near 800 there may be fewer tens than skills
    const tens = Math.round((gap - other) / 10);
    const least = tens >= mine.length ? 1 : 0;
    const shares = mine.map((s) => ({
      id: s.skillId,
      over: Math.max(0, (exactCost(s) * tens) / sum - least),
    }));
    const over = shares.reduce((n, s) => n + s.over, 0);
    const spare = tens - least * mine.length;
    const parts = shares.map((s) => ({ id: s.id, n: over > 0 ? (s.over * spare) / over : 0 }));
    let left = spare - parts.reduce((n, s) => n + Math.floor(s.n), 0);
    for (const s of parts.sort((a, b) => (b.n % 1) - (a.n % 1)))
      points.set(s.id, (least + Math.floor(s.n) + (left-- > 0 ? 1 : 0)) * 10);
  }
  return skills
    .map((s) => ({ ...s, points: points.get(s.skillId) ?? 0, exact: exactCost(s) }))
    .sort((a, b) => b.points - a.points || b.exact - a.exact || b.missed - a.missed);
}

/** Every skill with a scored miss, the costliest first. The ending shows three, then See all. */
export function reinforceSkills(
  answers: readonly ScoredAnswer[],
  scores: Record<ExamSection, number>
): ReinforceSkill[] {
  const costs = missCosts(answers, scores);
  const bySkill = new Map<string, { points: number; missed: number; total: number }>();
  answers.forEach((a, i) => {
    if (a.trial || !a.skill72) return;
    const s = bySkill.get(a.skill72) ?? { points: 0, missed: 0, total: 0 };
    s.total++;
    if (!a.correct) {
      s.missed++;
      s.points += costs[i];
    }
    bySkill.set(a.skill72, s);
  });
  const missed = [...bySkill.entries()]
    .filter(([, s]) => s.missed > 0)
    .map(([skillId, s]) => ({
      skillId,
      name: skill72(skillId)?.name ?? "A skill",
      points: 0,
      exact: Math.round(s.points * 10) / 10,
      missed: s.missed,
      total: s.total,
    }));
  return inTens(missed, scores);
}

/** Saved skills to reinforce, under the ids and names the site has today: a result is saved once, and
 *  the list of skills can change after it. Two that became one add up. */
export function reinforceOfToday(saved: readonly ReinforceSkill[]): ReinforceSkill[] {
  const out = new Map<string, ReinforceSkill>();
  for (const s of saved) {
    const skillId = currentSkillId(s.skillId);
    const same = out.get(skillId);
    out.set(skillId, {
      skillId,
      name: skill72(skillId)?.name ?? s.name,
      points: (same?.points ?? 0) + s.points,
      // only where every part has one: without it the points are shared out again in tens (scored-result.ts)
      ...(s.exact !== undefined && (!same || same.exact !== undefined)
        ? { exact: (same?.exact ?? 0) + s.exact }
        : {}),
      missed: (same?.missed ?? 0) + s.missed,
      total: (same?.total ?? 0) + s.total,
    });
  }
  return [...out.values()].sort(
    (a, b) => b.points - a.points || exactCost(b) - exactCost(a) || b.missed - a.missed
  );
}
