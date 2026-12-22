// What most likely happened on one question (founder, 2026-12-22: "we should be able to determine what is
// guessing and what is not"). Every answer gets a likelihood for each story, never one hard label; they add
// up to 1. Pure.
//
// It is Bayes' rule: how likely each story is before looking (from how well they know the skill), times how
// often that story looks like this (right or wrong, how long, which choices were touched). Every number
// below is an estimate, as there are no real students yet; check.ts says how far off the readings are.
import type { PlanAnswer } from "./evidence";

export const STORIES = [
  "knew",
  "slip",
  /** a wrong choice taken after real time and no doubt: the kind a trap is built for */
  "trap",
  "lost",
  "narrowed",
  "guessed",
  "no-time",
] as const;
export type Story = (typeof STORIES)[number];
export type Stories = Readonly<Record<Story, number>>;

/** What is known of the student before looking at one answer. */
export interface Before {
  /** The chance they know this question, 0 to 1. */
  knows: number;
  /** Their usual time against the expected time: 0.6 is someone quick. */
  pace: number;
  /** How often their very quick answers are right: near 0.25 they are guesses, near 0.9 they know. */
  quickRight: number;
  /** The clock was running out: this and the answers round it were all very quick, or blank, at the end. */
  squeezed: boolean;
}

/** Very quick, quick, usual, long: the shares of each story's answers that take that long. */
type Speeds = readonly [number, number, number, number];
const SPEED: Record<Exclude<Story, "knew">, Speeds> = {
  slip: [0.06, 0.3, 0.52, 0.12],
  trap: [0.01, 0.14, 0.65, 0.2],
  lost: [0.01, 0.1, 0.5, 0.39],
  narrowed: [0.005, 0.055, 0.5, 0.44],
  guessed: [0.6, 0.22, 0.1, 0.08],
  "no-time": [0.6, 0.3, 0.09, 0.01],
};
/** Under this share of the expected time a question can hardly have been read. */
export const VERY_QUICK = 0.2;
const QUICK = 0.45;
const LONG = 1.6;

const band = (ratio: number) =>
  ratio < VERY_QUICK ? 0 : ratio < QUICK ? 1 : ratio <= LONG ? 2 : 3;

/** Taps through several choices in a few seconds, or a long wait and then one sudden pick. */
function tapped(a: PlanAnswer): boolean {
  const picks = a.path?.picks ?? [];
  return picks.length >= 3 && picks.at(-1)!.at - picks[0].at < 5000;
}
const sudden = (a: PlanAnswer) => {
  const { path } = a;
  if (!path || a.typed || path.picks.length !== 1 || path.crossed.length > 0) return false;
  // nothing touched for far longer than the question takes, then the one pick ended it
  return path.picks[0].at > a.expected * 1000 * 2.2;
};

export function storiesOf(a: PlanAnswer, before: Before): Stories {
  if (a.blank) {
    // a blank is never knowledge: the clock, or giving up
    const clock = before.squeezed ? 0.9 : a.sitting?.timed ? 0.4 : 0.05;
    return {
      knew: 0,
      slip: 0,
      trap: 0,
      lost: 1 - clock,
      narrowed: 0,
      guessed: 0,
      "no-time": clock,
    };
  }
  const p = Math.min(0.97, Math.max(0.03, before.knows));
  const not = 1 - p;
  const weight: Record<Story, number> = {
    knew: p * 0.92,
    slip: p * 0.08,
    trap: not * 0.28,
    lost: not * 0.32,
    narrowed: not * 0.2,
    guessed: not * 0.2,
    "no-time": before.squeezed ? 0.8 : 0.005,
  };
  const luck = a.typed ? 0.02 : 0.25;
  const right: Record<Story, number> = {
    knew: 0.995,
    slip: 0,
    trap: 0,
    lost: a.typed ? 0.02 : 0.18,
    narrowed: a.typed ? 0.05 : 0.45,
    guessed: luck,
    "no-time": luck,
  };
  // the question against its own time, and against how fast this student is when they know it
  const against = (own: number) => a.seconds / Math.max(1, a.expected * own);
  const raw = band(against(1));
  const own = band(against(Math.min(1.5, Math.max(0.35, before.pace))));
  // their very quick answers earn belief only by being right
  const trust = Math.min(1, Math.max(0, (before.quickRight - 0.3) / 0.55));
  const knewSpeed: Speeds = [0.004 + 0.3 * trust, 0.2, 0.62, 0.16];
  for (const s of STORIES) {
    weight[s] *= a.ok ? right[s] : 1 - right[s];
    // knowing is judged by their own pace; the rest by whether it could be read at all
    weight[s] *= s === "knew" ? knewSpeed[raw === 0 ? 0 : own] : SPEED[s][raw];
  }
  const times = (change: Partial<Record<Story, number>>) => {
    for (const s of STORIES) weight[s] *= change[s] ?? 1;
  };
  const crossed = a.path?.crossed ?? [];
  if (crossed.length > 0) {
    if (a.key && crossed.includes(a.key)) times({ lost: 4, trap: 2.5, knew: 0.05, slip: 0.3 });
    else times({ narrowed: 3, guessed: 0.2, "no-time": 0.2 });
  }
  if (tapped(a)) times({ guessed: 8, knew: 0.2, slip: 0.3 });
  else if ((a.path?.picks.length ?? 0) >= 3) times({ narrowed: 3, knew: 0.4, trap: 0.4 });
  if (sudden(a)) times({ guessed: 5, knew: 0.6, trap: 0.5 });
  if (a.changed) times({ slip: 3, narrowed: 3, trap: 0.4, guessed: 0.6 });
  if (a.mistake === "stab") times({ guessed: 12, slip: 0.1, trap: 0.1 });
  else if (a.mistake) times({ slip: 6, trap: 3, guessed: 0.1, "no-time": 0.3 });
  const all = STORIES.reduce((n, s) => n + weight[s], 0);
  return Object.fromEntries(STORIES.map((s) => [s, weight[s] / all])) as Stories;
}

/** Which answers were given with the clock running out: the last ones of a timed sitting, from where every
 *  one of them was very quick or blank. Three at least, and only when the rest was not answered the same way. */
export function squeezedIn(answers: readonly PlanAnswer[]): Set<PlanAnswer> {
  const by = new Map<string, PlanAnswer[]>();
  for (const a of answers)
    if (a.sitting?.timed) by.set(a.sitting.id, [...(by.get(a.sitting.id) ?? []), a]);
  const out = new Set<PlanAnswer>();
  for (const list of by.values()) {
    const last = [...list].sort((a, b) => b.sitting!.place - a.sitting!.place);
    const until = last.findIndex((a) => !a.blank && a.seconds >= a.expected * 0.3);
    const tail = until < 0 ? last : last.slice(0, until);
    // a sitting clicked through all along is not a clock running out
    const rest = last.slice(tail.length);
    const quick = rest.filter((a) => a.blank || a.seconds < a.expected * 0.3).length;
    if (tail.length >= 3 && rest.length >= tail.length && quick <= rest.length * 0.2)
      for (const a of tail) out.add(a);
  }
  return out;
}
