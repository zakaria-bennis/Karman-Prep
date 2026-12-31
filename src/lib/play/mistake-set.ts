// Which mistakes a mistake set asks, and in what order (founder, 2026-12-28: shuffled, and "if we can avoid it, it's
// not something that they literally just made a mistake on"). Pure: the server gives the misses and the day.
//   When    mistakes from before yesterday first, then yesterday's, then today's: newer ones only fill the set up.
//   Which   by chance, with more of a chance for one missed more than once and for a skill with many mistakes left.
//           One skill takes at most three places while other skills of the same days have mistakes to ask.
//   Order   mixed, no skill twice in a row where that can be helped.
import { addDayKey } from "@/lib/dates/calendar-days";
import { dayKey } from "@/lib/student/streak";

export type Mistake = {
  questionId: string;
  /** When it was last missed. */
  at: string;
  /** How many times it was missed. */
  times?: number;
};
/** The skill a mistake is on; one with none counts as a skill of its own. */
type SkillOf<T> = (m: T) => string | undefined;

const MOST_OF_ONE_SKILL = 3;
/** Past these, more misses, or more mistakes on a skill, add nothing to a mistake's chance. */
const TIMES_COUNTED = 4;
const MISTAKES_COUNTED = 6;

/** Every mistake, the ones to ask first at the front. */
export function rankMistakes<T extends Mistake>(
  mistakes: readonly T[],
  skillOf: SkillOf<T>,
  now: Date,
  random: () => number = Math.random,
  /** The student's own time zone: "yesterday" is theirs. */
  zone?: string
): T[] {
  const today = dayKey(now, zone);
  const yesterday = addDayKey(today, -1);
  const nameOf = (m: T) => skillOf(m) ?? m.questionId;
  const onSkill = new Map<string, number>();
  for (const m of mistakes) onSkill.set(nameOf(m), (onSkill.get(nameOf(m)) ?? 0) + 1);
  const weight = (m: T) =>
    Math.min(TIMES_COUNTED, m.times ?? 1) *
    (1 + Math.min(MISTAKES_COUNTED, onSkill.get(nameOf(m)) ?? 1) / MISTAKES_COUNTED);
  const age = (m: T) => {
    const day = dayKey(m.at, zone);
    return day < yesterday ? 0 : day === yesterday ? 1 : 2;
  };
  const taken = new Map<string, number>();
  return [0, 1, 2].flatMap((tier) => {
    // a weighted shuffle: the smaller the draw, the earlier it comes
    const drawn = mistakes
      .filter((m) => age(m) === tier)
      .map((m) => ({ m, draw: -Math.log(1 - random()) / weight(m) }))
      .sort((a, b) => a.draw - b.draw);
    const first: T[] = [];
    const over: T[] = [];
    for (const { m } of drawn) {
      const n = (taken.get(nameOf(m)) ?? 0) + 1;
      taken.set(nameOf(m), n);
      (n <= MOST_OF_ONE_SKILL ? first : over).push(m);
    }
    return [...first, ...over];
  });
}

/** The same mistakes in a mixed order, no skill twice in a row where that can be helped. */
export function mixSkills<T extends { questionId: string }>(
  mistakes: readonly T[],
  skillOf: SkillOf<T>,
  random: () => number = Math.random
): T[] {
  const groups = new Map<string, T[]>();
  for (const m of mistakes) {
    const name = skillOf(m) ?? m.questionId;
    groups.set(name, [...(groups.get(name) ?? []), m]);
  }
  const out: T[] = [];
  let last: string | null = null;
  while (out.length < mistakes.length) {
    const left = [...groups].filter(([, ms]) => ms.length);
    const others = left.filter(([name]) => name !== last);
    const from = others.length ? others : left;
    // a skill that holds half of what is left goes now, or it would be left over at the end
    const need = (mistakes.length - out.length) / 2;
    const [name, ms] =
      from.find(([, of]) => of.length > need) ??
      from[Math.min(from.length - 1, Math.floor(random() * from.length))];
    out.push(...ms.splice(Math.min(ms.length - 1, Math.floor(random() * ms.length)), 1));
    last = name;
  }
  return out;
}
