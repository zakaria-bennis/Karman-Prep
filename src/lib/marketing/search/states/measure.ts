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

/** Where a score stands against the range a university gives. */
export function standing(score: number, { from, to }: Pick<Admits, "from" | "to">): string {
  if (score > to) return "Above the range";
  if (score >= from) return "In the range";
  return `${from - score} points to go`;
}

/** How many of a state's universities a score has reached the range of. */
export const reached = (n: number, of: number, score: number) =>
  n === 0
    ? `${score} is below the range at all ${of}.`
    : `${score} reaches the range at ${n === of ? `all ${of}` : `${n} of ${of}`}.`;

export const dollars = (n: number) => `$${n.toLocaleString("en-US")}`;
