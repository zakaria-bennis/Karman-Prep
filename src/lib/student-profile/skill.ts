// One skill of one student: how well they know it, how sure that is, why they miss it, and the one reading
// the study plan acts on. Pure.
import { bandOf, markOf } from "@/lib/exams/pacing";
import type { PlanAnswer } from "./evidence";
import { STORIES, squeezedIn, storiesOf, VERY_QUICK, type Stories, type Story } from "./stories";

export type Reading =
  /** too few answers to say */
  | "unknown"
  /** misses questions at an ordinary pace, the easier ones too */
  | "gap"
  /** what they get right is mostly guessed */
  | "guessing"
  /** right on most, misses the hard ones */
  | "ceiling"
  /** right, but well over the time */
  | "slow"
  /** wrong, and well under the time, on something they get when they take it */
  | "rushing"
  /** had it right and changed it */
  | "doubting"
  /** used to get it, misses it now */
  | "forgot"
  /** knows it; the misses are slips */
  | "slips"
  /** on the way up */
  | "shaky"
  /** nothing to mend; one slip is a slip */
  | "fine";

export interface Told extends PlanAnswer {
  stories: Stories;
}
export interface SkillPicture {
  /** The chance they know a middle question of it, luck taken out: 0 to 1. */
  knows: number;
  /** How much stands behind that: 0 nothing, 1 plenty. */
  sure: number;
  reading: Reading;
  /** The share of the misses each story explains. */
  why: Readonly<Record<Story, number>>;
  /** Time on what they get right, against the usual time; null before three. */
  pace: number | null;
}

const RECENT = 12;
const ENOUGH = 4;
/** An answer this many answers ago counts half. */
const HALF_LIFE = 8;
/** With few answers a skill is taken to stand where the section does. */
const PRIOR = 3;
/** How much harder a question gets with each step of difficulty (1 to 7), 4 being the middle. */
export const STEP = 0.07;

const rate = (list: readonly PlanAnswer[]) =>
  list.length ? list.filter((a) => a.ok).length / list.length : 1;
const middle = (list: readonly number[]) => {
  const s = [...list].sort((a, b) => a - b);
  return s.length ? s[Math.floor(s.length / 2)] : null;
};
const clamp = (n: number) => Math.min(0.98, Math.max(0.02, n));

/** What an answer says about knowing: 1 it is known, 0 it is not; and how much it says. */
export function says(a: Told): { knew: number; weight: number } {
  const s = a.stories;
  // a slip is knowledge that went wrong; time running out says nothing either way; a guess says little
  return { knew: s.knew + s.slip + 0.4 * s.narrowed, weight: 1 - s["no-time"] - 0.5 * s.guessed };
}

/** `told`: newest first. */
export function knowing(told: readonly Told[], prior: number): { knows: number; weight: number } {
  let sum = PRIOR * prior;
  let all = PRIOR;
  told.forEach((a, i) => {
    const { knew, weight } = says(a);
    const w = weight * 0.5 ** (i / HALF_LIFE);
    // right on a hard one says more than right on an easy one, and the other way round for a miss
    sum += w * clamp(knew + (a.difficulty - 4) * STEP * (knew > 0.5 ? 1 : 0.5));
    all += w;
  });
  return { knows: clamp(sum / all), weight: all - PRIOR };
}

/** The student-wide numbers a story needs, from all their answers. */
export function habitsOfPace(answers: readonly PlanAnswer[]) {
  const right = answers.filter((a) => a.ok && !a.blank && a.seconds >= a.expected * VERY_QUICK);
  const quick = answers.filter((a) => !a.blank && a.seconds < a.expected * VERY_QUICK);
  const pace = right.length >= 8 ? middle(right.map((a) => a.seconds / a.expected))! : 1;
  // twenty quick answers settle it; before that it leans to "a very quick answer is mostly a guess"
  const quickRight = (quick.filter((a) => a.ok).length + 6 * 0.3) / (quick.length + 6);
  return { pace, quickRight };
}

/** Every answer with its stories. Twice over: the first pass takes a rough view of each skill, the second
 *  uses what the first found. `answers`: newest first. */
export function tell(answers: readonly PlanAnswer[]): Told[] {
  const { pace, quickRight } = habitsOfPace(answers);
  const squeezed = squeezedIn(answers);
  const overall = clamp((rate(answers) - 0.2) / 0.8);
  const start = answers.length >= 10 ? overall : 0.55;
  let knows = new Map<string, { knows: number; weight: number }>();
  let told: Told[] = [];
  for (let pass = 0; pass < 2; pass++) {
    told = answers.map((a) => ({
      ...a,
      stories: storiesOf(a, {
        knows: clamp((knows.get(a.skillId)?.knows ?? start) - (a.difficulty - 4) * STEP),
        pace,
        quickRight,
        squeezed: squeezed.has(a),
      }),
    }));
    const by = Map.groupBy(told, (a) => a.skillId);
    knows = new Map([...by].map(([id, list]) => [id, knowing(list, start)]));
  }
  return told;
}

/** `told`: one skill's, newest first. `changesHelp`: over all their answers a change of mind helps as often
 *  as it hurts, so a change is not the trouble here. */
export function readingOf(told: readonly Told[], changesHelp = false): Reading {
  // the clock running out is about the clock, not about the skill
  const list = told.filter((a) => a.stories["no-time"] < 0.5);
  const recent = list.slice(0, RECENT);
  const missed = recent.filter((a) => !a.ok);
  if (recent.length < ENOUGH) return missed.length >= 2 ? "gap" : "unknown";
  const right = recent.filter((a) => a.ok);
  const sum = (from: readonly Told[], s: Story) => from.reduce((n, a) => n + a.stories[s], 0);
  const half = (n: number) => n >= 2 && n * 2 >= missed.length;
  const mark = (a: Told) => markOf(a.seconds, a.expected, true);
  // guesses are not knowledge, however they come out
  const guessed = sum(recent, "guessed");
  const slowly = recent.filter((a) => mark(a) !== "fast");
  if (
    guessed >= 2.5 &&
    guessed >= recent.length * 0.4 &&
    !(slowly.length >= 3 && rate(slowly) >= 0.75)
  )
    return "guessing";
  // well over the time on what they get right: the pace comes first, unless they miss a lot too
  if (
    right.length >= 3 &&
    rate(recent) >= 0.7 &&
    right.filter((a) => mark(a) === "slow").length * 2 >= right.length
  )
    return "slow";
  if (missed.length < 2) return "fine";
  if (half(missed.filter((a) => mark(a) === "fast").length)) return "rushing";
  if (!changesHelp && half(missed.filter((a) => a.changed).length)) return "doubting";
  const now = list.slice(0, 5);
  const then = list.slice(5, 5 + RECENT);
  if (now.filter((a) => !a.ok).length >= 2 && then.length >= ENOUGH && rate(then) >= 0.8)
    return "forgot";
  const hard = recent.filter((a) => bandOf(a.difficulty) === "hard");
  const rest = recent.filter((a) => bandOf(a.difficulty) !== "hard");
  if (rate(recent) >= 0.6 && sum(missed, "slip") * 2 >= missed.length) return "slips";
  if (hard.filter((a) => !a.ok).length >= 2 && rest.length >= 3 && rate(rest) >= 0.75)
    return "ceiling";
  if (rate(rest.length ? rest : recent) < 0.6) return "gap";
  return rate(recent) < 0.75 ? "shaky" : "fine";
}

export function pictureOf(
  told: readonly Told[],
  prior: number,
  changesHelp: boolean
): SkillPicture {
  const { knows, weight } = knowing(told, prior);
  const missed = told.slice(0, RECENT).filter((a) => !a.ok);
  const right = told.slice(0, RECENT).filter((a) => a.ok);
  return {
    knows,
    sure: weight / (weight + 4),
    reading: readingOf(told, changesHelp),
    why: Object.fromEntries(
      STORIES.map((s) => [
        s,
        missed.length ? missed.reduce((n, a) => n + a.stories[s], 0) / missed.length : 0,
      ])
    ) as Record<Story, number>,
    pace: right.length >= 3 ? middle(right.map((a) => a.seconds / a.expected)) : null,
  };
}
