// The student's mistakes as a tutor goes through them (SessionMode.tsx): grouped by domain, inside it by
// skill, each with where it was missed (founder, 2026-12-22). What the student flagged comes first, then
// the domain of the skill planned first. Pure, so it is unit-tested (steps.test.ts).
import type { PlanItem } from "./brief";
import type { FlaggedQuestion } from "./types";

/** The part of an asked question the list reads. */
export interface StepQuestion {
  id: string;
  questionId?: string;
  day: number;
  right: boolean;
  skill: string;
  domain: string;
}

export interface MistakeGroup<Q> {
  /** "flagged", or the domain's name. */
  id: string;
  title: string;
  questions: Q[];
  /** On the flagged group: what was asked about each question, by the question's id here. A flag whose
   *  question is gone has none. */
  flags: { flag: FlaggedQuestion; question: string | null }[];
}

/** The most questions on one planned skill, of the other misses, and of the last exam's. */
export const SKILL_MAX = 8;
export const REST_MAX = 12;

export function mistakesOf<Q extends StepQuestion>(input: {
  /** Every question of the last two months, newest first, and the exams' misses. */
  asked: readonly Q[];
  plan: readonly PlanItem[];
  /** What the student flagged, each with its question when there still is one. */
  flags: readonly { flag: FlaggedQuestion; q: Q | null }[];
  /** Ids missed since the last session, the most useful first (rules.ts, buildBrief), then the last
   *  exam's. */
  queue: readonly string[];
}): MistakeGroup<Q>[] {
  const out: MistakeGroup<Q>[] = [];
  const flagged = input.flags.flatMap(({ q }) => (q ? [q] : []));
  if (input.flags.length > 0)
    out.push({
      id: "flagged",
      title: "Flagged",
      questions: flagged,
      flags: input.flags.map(({ flag, q }) => ({ flag, question: q?.id ?? null })),
    });
  // a flagged question is not asked again among the rest
  const again = new Set(flagged.map((q) => q.questionId));
  const missed = input.asked.filter((q) => !q.right && !(q.questionId && again.has(q.questionId)));
  const at = new Map(input.plan.map((p, i) => [p.skill, i]));
  const chosen = new Set(
    input.plan.flatMap((p) =>
      missed
        .filter((q) => q.skill === p.skill)
        .slice(0, SKILL_MAX)
        .map((q) => q.id)
    )
  );
  const rest = new Set(missed.filter((q) => !chosen.has(q.id)).map((q) => q.id));
  let left = REST_MAX;
  for (const id of input.queue)
    if (left > 0 && rest.has(id)) {
      chosen.add(id);
      rest.delete(id);
      left -= 1;
    }
  const mine = missed.filter((q) => chosen.has(q.id));
  const count = (of: (q: Q) => string, name: string) => mine.filter((q) => of(q) === name).length;
  /** The planned skills in the plan's order, then the one missed most. */
  const skills = [...new Set(mine.map((q) => q.skill))].sort(
    (a, b) =>
      (at.get(a) ?? 99) - (at.get(b) ?? 99) || count((q) => q.skill, b) - count((q) => q.skill, a)
  );
  for (const domain of new Set(
    skills.flatMap((s) => mine.filter((q) => q.skill === s).map((q) => q.domain))
  ))
    out.push({
      id: domain,
      title: domain,
      questions: skills.flatMap((s) => mine.filter((q) => q.skill === s && q.domain === domain)),
      flags: [],
    });
  return out;
}

/** "question 4", or on a full-length exam "module 2, question 22". */
export const placeWords = (q: {
  number: number;
  place?: { module: 1 | 2; number: number };
}): string =>
  q.place ? `module ${q.place.module}, question ${q.place.number}` : `question ${q.number}`;
