// A score measured against a state's scholarships and its universities: what it reaches, and what comes next.
import type { Admits, Award, ClassOf } from "./types";

/** The awards this score reaches, and the first one it does not. */
export function reach(awards: readonly Award[], year: ClassOf, score: number) {
  const got = awards.filter((a) => score >= a.needs[year]);
  const next = awards.find((a) => score < a.needs[year]) ?? null;
  return { best: got.at(-1) ?? null, next, togo: next ? next.needs[year] - score : 0 };
}

/** What the score box says under the score. */
export function says(awards: readonly Award[], year: ClassOf, score: number): string {
  const { best, next, togo } = reach(awards, year, score);
  if (!best && next)
    return `You're ${togo} points from ${next.name}, at ${next.needs[year]}, which pays ${next.pays}.`;
  if (!best) return "";
  const got = `${score} meets the score for ${best.name}, which pays ${best.pays}.`;
  return next
    ? `${got} ${togo} more points reach ${next.name}, at ${next.needs[year]}, which pays ${next.share}.`
    : got;
}

/** Where a score stands against the middle half of a university's admitted students. */
export function standing(score: number, { from, to }: Admits): string {
  if (score > to) return "Above the middle half";
  if (score >= from) return "In the middle half";
  return `${from - score} points to go`;
}

/** A score's place on the chart, from 0 to 100. */
export const CHART = { from: 1050, to: 1550, step: 100 } as const;
export const at = (score: number) =>
  ((Math.min(CHART.to, Math.max(CHART.from, score)) - CHART.from) / (CHART.to - CHART.from)) * 100;
