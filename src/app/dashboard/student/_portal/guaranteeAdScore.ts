// The numbers on the Guarantee advertisement (GuaranteeAds.tsx): the score it starts from, the
// points each program guarantees for that score, and how a gain is shared between the two sections.
import type { PortalData } from "@/lib/portal/data";
import {
  guaranteeMax,
  guaranteedGain,
  PRO_GUARANTEE,
  proGuaranteedGain,
} from "@/lib/marketing/offer";

export type Program = "pro" | "cohort" | "private";
export type Start = { total: number; rw: number; math: number };

/** The sample score, for a student with no score of their own, or one too high for a target. */
export const SAMPLE: Start = { total: 1180, rw: 590, math: 590 };

/** The points a program guarantees for a starting score, or null where it sets no target. */
export function programGain(program: Program, total: number): number | null {
  return program === "pro" ? proGuaranteedGain(total) : guaranteedGain(total, program);
}

/** The most a program guarantees: what the sample score is shown gaining. */
export const programMax = (program: Program) =>
  program === "pro" ? PRO_GUARANTEE.bands[0].gain : guaranteeMax(program);

/** The score the advertisement starts from: the student's latest full-length exam; a Practice
 *  student with no exam yet starts from today's predicted score (Free has none, portal/locks.ts).
 *  Anyone else, and a score at which any of the three programs sets no target, sees the sample. */
export function adStart(data: Pick<PortalData, "planId" | "student"> | null): Start {
  if (!data) return SAMPLE;
  const last = [...data.student.exams].sort((a, b) => b.day - a.day)[0];
  const own =
    last?.score ?? (data.planId === "practice" && data.student.now > 0 ? data.student.now : 0);
  const total = Math.round(own / 10) * 10;
  const targets = (["pro", "cohort", "private"] as const).every((p) => programGain(p, total));
  if (total < 400 || !targets) return SAMPLE;
  if (last?.rw && last.math && last.rw + last.math === total)
    return { total, rw: last.rw, math: last.math };
  const rw = Math.round(total / 20) * 10;
  return { total, rw, math: total - rw };
}

/** How a guaranteed gain is shared between the two sections: never evenly. The larger share is
 *  half plus 10 or 20 (from 200 points, sometimes 30): 100 is 60/40 or 70/30, 200 is 110/90,
 *  120/80 or 130/70; a gain whose half is not a ten, like 50, is 30/20. Either section may take the
 *  larger share, and neither section passes 800. */
export function sectionGains(points: number, start: Start, roll: () => number = Math.random) {
  const half = points / 2;
  const extras =
    half % 10 !== 0 ? [0] : points >= 200 ? [10, 20, 30] : points >= 100 ? [10, 20] : [10];
  const big = Math.min(
    points,
    Math.ceil(half / 10) * 10 + extras[Math.floor(roll() * extras.length)]!
  );
  let rw = roll() < 0.5 ? big : points - big;
  rw = Math.max(points - (800 - start.math), Math.min(rw, 800 - start.rw));
  return { rw, math: points - rw };
}
