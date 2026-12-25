/*
 * The hints a student can open before answering, one at a time (founder, 2026-12-25): the question's own
 * hint first, then the first steps of its explanation (quiz_questions.explanation_parts, version 2), which
 * go from where to look to what to make of it. A step is a hint only while it gives nothing away, so the
 * list ends at the first one that would: a question has one hint, two or three. They speak only about the
 * question on screen, and light words of the passage or the question, never a choice. Pure.
 */
import { readGuide, uncolored, type GuideStep, type Part } from "@/lib/explanations/guide";

/** What a hint lights on the question. */
export type Spot = Exclude<Part, { in: "A" | "B" | "C" | "D" }>;
export type Hint = { say: string; spots: Spot[] };
/** `hints`: every one the question has. `taken`: how many the student has opened. */
export type HintsGiven = { hints: Hint[]; taken: number };

export const MOST_HINTS = 3;
/** A hint is read at a glance; a longer step is an explanation. */
const LONGEST = 330;
/** More than this is a paragraph, and lighting it points at nothing. */
const LONGEST_SPOT = 190;

export type HintedQuestion = {
  hint: string | null;
  explanation_parts?: unknown;
  /** A letter, or the answer as it is typed. */
  correct_answer: string;
  answer_choices: readonly { letter: string; choice_text: string | null }[];
};

/** Words and numbers only, for comparing: "\(25{,}350\)" and "25350" are the same. */
const plain = (text: string) =>
  text
    .replace(/<[^>]+>/g, " ")
    .replace(/(\d)(?:\{,\}|,)(?=\d{3})/g, "$1")
    .replace(/\\[td]?frac\{(\d+)\}\{(\d+)\}/g, "$1/$2")
    .replace(/\\(?:text|mathrm)\{([^}]*)\}/g, "$1")
    .replace(/\u2212/g, "-")
    .replace(/\\[a-z]+/gi, " ")
    .toLowerCase()
    .replace(/[^\p{L}\p{N}./-]+|[./-](?![\p{L}\p{N}])/gu, " ")
    .trim();
const holds = (text: string, words: string) => !!words && ` ${text} `.includes(` ${words} `);
/** The word, or one of its family: "accurate" is in "accuracy". */
const holdsKin = (text: string, word: string) =>
  holds(text, word) ||
  (/^\p{L}{6,}$/u.test(word) &&
    ` ${text}`.includes(` ${word.slice(0, Math.max(5, word.length - 3))}`));

/** What only an explanation can say: it names the answer, or a step the student has not seen. */
const NOT_A_HINT =
  /\b(choices?|options?|answers?|correct|wrong|incorrect)\b|\b(first|second|third|last|next|previous|earlier) steps?\b|\bsteps? \d/;

/** The words of the right choice that no other choice has: saying one points at it. */
function telling(q: HintedQuestion): string[] {
  const right = q.answer_choices.find((c) => c.letter === q.correct_answer);
  if (!right) return [plain(q.correct_answer)];
  const others = new Set(
    q.answer_choices
      .filter((c) => c !== right)
      .flatMap((c) => plain(c.choice_text ?? "").split(" "))
  );
  return plain(right.choice_text ?? "")
    .split(" ")
    .filter((w) => !others.has(w) && (/\d/.test(w) || w.length > 3));
}

/** Whether saying this before the answer is in would give it away. */
function givesAway(step: GuideStep, q: HintedQuestion, tells: readonly string[]): boolean {
  if (step.out?.length || step.fill || step.kinds) return true;
  const said = plain(uncolored(`${step.lead ?? ""}. ${step.say}`));
  if (NOT_A_HINT.test(said)) return true;
  if (q.answer_choices.some((c) => holds(said, plain(c.choice_text ?? "")))) return true;
  return tells.some((w) => holdsKin(said, w));
}

const inQuestion = (part: Part | undefined): part is Spot =>
  !!part && !("in" in part && /^[A-D]$/.test(part.in));
const short = (spot: Spot) => !("words" in spot) || spot.words.length <= LONGEST_SPOT;

/** The words a hint quotes are the ones it is about. */
const quoted = (say: string): Spot[] =>
  [...say.matchAll(/“([^”]+)”/g)].map((m) => ({ in: "text", words: m[1].replace(/[,.]$/, "") }));

const keyOf = (spot: Spot) => JSON.stringify(spot);

export function hintsOf(q: HintedQuestion): Hint[] {
  const first = q.hint?.trim();
  if (!first) return [];
  const guide = readGuide(q.explanation_parts);
  const right = q.answer_choices.find((c) => c.letter === q.correct_answer)?.choice_text;
  const answer = plain(right ?? q.correct_answer);
  const lit = (step: GuideStep): Spot[] =>
    Object.entries(step.tint ?? {})
      .filter(([, tone]) => tone !== "no" && tone !== "bad")
      .map(([id]) => guide?.parts[id])
      .filter(inQuestion)
      .filter(short)
      // the answer itself can stand in the passage
      .filter((s) => !answer || plain("words" in s ? s.words : s.value) !== answer);
  const tells = telling(q);
  const steps: GuideStep[] = [];
  // the last step ends on the answer
  for (const step of guide?.steps.slice(0, -1) ?? []) {
    if (steps.length === MOST_HINTS - 1 || givesAway(step, q, tells)) break;
    if (uncolored(step.say).length > LONGEST) break;
    steps.push(step);
  }
  // where to look can be shown even when what the first step says about it cannot be said yet
  const own = quoted(first);
  const start = steps[0] ?? guide?.steps[0];
  const hints: Hint[] = [{ say: first, spots: own.length || !start ? own : lit(start) }];
  const shown = new Set(hints[0].spots.map(keyOf));
  for (const step of steps) {
    const all = lit(step);
    // what an earlier hint lit steps back, so the eye goes to what is new
    const fresh = all.filter((s) => !shown.has(keyOf(s)));
    all.forEach((s) => shown.add(keyOf(s)));
    hints.push({ say: uncolored(step.say), spots: fresh.length ? fresh : all });
  }
  return hints;
}
