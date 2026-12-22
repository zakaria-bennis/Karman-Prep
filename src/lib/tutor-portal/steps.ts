// A session, step by step: the skills the tutor planned, each with the questions the student missed on
// it lately, then what they flagged, then the rest of their misses. Pure, so it is unit-tested
// (steps.test.ts).
import type { PlanItem } from "./brief";
import type { FlaggedQuestion } from "./types";

/** The part of an asked question the steps read. */
export interface StepQuestion {
  id: string;
  questionId?: string;
  day: number;
  right: boolean;
  skill: string;
}

export interface Step<Q> {
  id: string;
  kind: "skill" | "flagged" | "rest";
  title: string;
  /** Its place in the plan, for "Covered". */
  at?: number;
  covered: boolean;
  questions: Q[];
  /** On the flagged step: what was asked about each question, by the question's id here. A flag whose
   *  question is gone has none. */
  flags: { flag: FlaggedQuestion; question: string | null }[];
}

/** The most questions on one skill, and in the rest. */
export const SKILL_MAX = 8;
export const REST_MAX = 12;

export function stepsOf<Q extends StepQuestion>(input: {
  /** Every question of the last two months, newest first. */
  asked: readonly Q[];
  plan: readonly PlanItem[];
  /** What the student flagged, each with its question when there still is one. */
  flags: readonly { flag: FlaggedQuestion; q: Q | null }[];
  /** Ids missed since the last session, the most useful first (rules.ts, buildBrief). */
  queue: readonly string[];
}): Step<Q>[] {
  const missed = input.asked.filter((q) => !q.right);
  const used = new Set<string>();
  const steps: Step<Q>[] = input.plan.map((p, at) => {
    const questions = missed.filter((q) => q.skill === p.skill).slice(0, SKILL_MAX);
    questions.forEach((q) => used.add(q.id));
    return {
      id: `skill ${p.skill}`,
      kind: "skill",
      title: p.skill,
      at,
      covered: p.covered,
      questions,
      flags: [],
    };
  });
  if (input.flags.length > 0) {
    const questions = input.flags.flatMap(({ q }) => (q ? [q] : []));
    // the same question among the rest is not asked twice
    const again = new Set(questions.map((q) => q.questionId));
    input.asked.forEach((q) => q.questionId && again.has(q.questionId) && used.add(q.id));
    steps.push({
      id: "flagged",
      kind: "flagged",
      title: "Flagged",
      covered: false,
      questions,
      flags: input.flags.map(({ flag, q }) => ({ flag, question: q?.id ?? null })),
    });
  }
  const byId = new Map(missed.map((q) => [q.id, q]));
  const rest = input.queue
    .flatMap((id) => (byId.has(id) && !used.has(id) ? [byId.get(id)!] : []))
    .slice(0, REST_MAX);
  if (rest.length > 0)
    steps.push({
      id: "rest",
      kind: "rest",
      title: "Other misses",
      covered: false,
      questions: rest,
      flags: [],
    });
  return steps;
}

/** The start of a question's words, to tell one mistake from another in a list: the question itself when
 *  a passage runs before it, without the math's own markup. */
export function firstWords(prompt: string, max = 64): string {
  const plain = prompt
    .replace(/\$([^$]*)\$/g, "$1")
    .replace(/\\[()[\]]/g, "")
    .replace(/\\(?:d?frac)\{([^{}]*)\}\{([^{}]*)\}/g, "$1/$2")
    .replace(/\\(?:left|right|,|;|!)/g, "")
    .replace(
      /\\([a-zA-Z]+)/g,
      (_, w: string) => ({ times: "×", cdot: "·", leq: "≤", geq: "≥", pi: "π" })[w] ?? ""
    )
    .replace(/\^\{?([23])\}?/g, (_, n: string) => (n === "2" ? "²" : "³"))
    .replace(/[{}*_]/g, "")
    .replace(/(^|[\s(=])-(?=\d)/g, "$1−")
    .replace(/\s+/g, " ")
    .trim();
  if (plain.length <= max) return plain;
  const cut = plain.slice(0, max);
  return `${cut.slice(0, Math.max(cut.lastIndexOf(" "), max - 14)).replace(/[\s,;:]+$/, "")}…`;
}
