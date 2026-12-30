/*
 * Section scoring like the digital SAT: every operational answer in both modules goes into one
 * maximum-likelihood ability estimate (3PL, 2PL for grid-ins), so which questions a student got
 * right matters, not only how many. Unscored (pretest) questions are left out. The estimate becomes a
 * 200-800 score with a range of one standard error either side, like the SAT score report.
 */
import { mle, type Response } from "./irt";
import { paramsOf, type EngineItem, type Section } from "./params";
import { ROUTING_MEDIAN_SCORE } from "./routing";
import { clampScale, rawScale, roundToTen } from "./scale";

export type AnsweredItem = { item: EngineItem; correct: boolean; pretest?: boolean };

/**
 * After the easier second module, the part of a score above the routing cut counts for three quarters
 * (founder, 2026-12-30: "Lower them now"). Published Bluebook results showed the engine about 22 points
 * high there, and level elsewhere; the evidence is thin, 14 results (scripts/sat-engine/easier-half.md).
 * The curve and the cut stay as fitted. Scores at or under the cut, and all after the harder module, are
 * the same as before, and more right never scores lower for it.
 */
export const EASIER_HALF_SHARE = 0.75;

/** An unrounded score after the easier second module, with the part above the cut brought down. */
export function easierHalfScale(section: Section, scale: number): number {
  const cut = ROUTING_MEDIAN_SCORE[section];
  return scale > cut ? cut + (scale - cut) * EASIER_HALF_SHARE : scale;
}

export type SectionResult = {
  section: Section;
  theta: number;
  se: number;
  score: number;
  /** Score range, one standard error either side, rounded to 10. */
  low: number;
  high: number;
  right: number;
  scored: number;
  route: "harder" | "easier";
};

export function toResponses(answers: readonly AnsweredItem[]): Response[] {
  return answers
    .filter((a) => !a.pretest)
    .map((a) => ({ item: paramsOf(a.item), correct: a.correct }));
}

export function scoreSection(input: {
  section: Section;
  module1: readonly AnsweredItem[];
  module2: readonly AnsweredItem[];
  route: "harder" | "easier";
  /** False for the placement exam: its easier module is as hard as a usual harder one, so the results
   *  the lowering was measured on say nothing about it. */
  lowerEasierHalf?: boolean;
}): SectionResult {
  const operational = [...input.module1, ...input.module2].filter((a) => !a.pretest);
  const { theta, se } = mle(toResponses(operational));
  const lowered = input.route === "easier" && input.lowerEasierHalf !== false;
  const scoreAt = (ability: number) => {
    const scale = rawScale(input.section, ability);
    return clampScale(roundToTen(lowered ? easierHalfScale(input.section, scale) : scale));
  };
  return {
    section: input.section,
    theta,
    se,
    score: scoreAt(theta),
    low: scoreAt(theta - se),
    high: scoreAt(theta + se),
    right: operational.filter((a) => a.correct).length,
    scored: operational.length,
    route: input.route,
  };
}

export function totalScore(reading: SectionResult, math: SectionResult) {
  return {
    score: reading.score + math.score,
    low: reading.low + math.low,
    high: reading.high + math.high,
  };
}
