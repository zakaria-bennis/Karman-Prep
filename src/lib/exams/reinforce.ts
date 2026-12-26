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
  /** Scale points the misses in this skill cost, rounded. */
  points: number;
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
export function missCosts(answers: readonly ScoredAnswer[]): number[] {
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
    for (const i of misses) costs[i] = Math.max(0, costs[i] / (ORDERS * 2));
  }
  return costs;
}

/** Every skill with a scored miss, the costliest first. The ending shows three, then See all. */
export function reinforceSkills(answers: readonly ScoredAnswer[]): ReinforceSkill[] {
  const costs = missCosts(answers);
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
  return [...bySkill.entries()]
    .filter(([, s]) => s.missed > 0)
    .map(([skillId, s]) => ({
      skillId,
      name: skill72(skillId)?.name ?? "A skill",
      points: Math.max(1, Math.round(s.points)),
      missed: s.missed,
      total: s.total,
    }))
    .sort((a, b) => b.points - a.points || b.missed - a.missed);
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
      missed: (same?.missed ?? 0) + s.missed,
      total: (same?.total ?? 0) + s.total,
    });
  }
  return [...out.values()].sort((a, b) => b.points - a.points || b.missed - a.missed);
}
