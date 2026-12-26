/*
 * What one remix is for (founder, 2026-12-24): the student's own mistake, and how hard. It sets the same
 * trap they fell into, so getting it right shows the mistake is gone; and it follows how the last one went:
 * right, a step harder; wrong, a step simpler, on the part that failed. A remix is kept by the mistake and
 * the step, never by the student, so the next one who falls into the same trap is given it at once. Pure.
 */
import { explained, type RemixSource } from "./brief";
import { parseNumericAnswer } from "@/lib/numeric-answer";
import { MISTAKE_WORDS, typedMistake } from "@/lib/student-profile/typed";

/** Against the question it came from: a step simpler, the same, a step harder. */
export type Level = -1 | 0 | 1;
export interface Aim {
  /** What it is kept by: the wrong choice's letter, a wrong number an explanation names ("=12"), or the
   *  kind of slip ("sign"). Null: no mistake that can be named. */
  slip: string | null;
  /** The same, in words for the writer. */
  mistake: string | null;
  level: Level;
}
export const PLAIN: Aim = { slip: null, mistake: null, level: 0 };

function mistakeOf(source: RemixSource, given: string): Pick<Aim, "slip" | "mistake"> {
  const answer = given.trim();
  const wrong = explained(source)?.wrong ?? {};
  if (source.answer_format === "multiple_choice") {
    const choice = source.answer_choices.find((c) => c.letter === answer);
    if (!choice || answer === source.correct_answer) return PLAIN;
    const why = wrong[answer]?.say;
    return {
      slip: answer,
      mistake: `They chose ${answer}${choice.choice_text?.trim() ? `: ${choice.choice_text.trim()}` : ""}.${why ? ` Why it is wrong: ${why}` : ""}`,
    };
  }
  const value = parseNumericAnswer(answer);
  if (value === null) return PLAIN;
  const named = Object.entries(wrong).find(([a]) => parseNumericAnswer(a) === value);
  if (named)
    return {
      slip: `=${value}`.slice(0, 24),
      mistake: `They typed ${answer}. Why it is wrong: ${named[1].say}`,
    };
  // any other wrong number is nobody else's mistake: one written for it would serve one student
  const kind = typedMistake(answer, [source.correct_answer], false);
  return kind && kind !== "stab"
    ? { slip: kind, mistake: `They typed ${answer}: ${MISTAKE_WORDS[kind]}.` }
    : PLAIN;
}

/** `last`: the newest one they answered on this question. */
export function aimOf(
  source: RemixSource,
  given: string,
  last: { level: number; correct: boolean | null } | undefined
): Aim {
  const next = last ? last.level + (last.correct ? 1 : -1) : 0;
  const hard = source.difficulty_level + Math.sign(next);
  // there is nothing below the easiest or above the hardest
  const level = (hard < 1 || hard > 7 ? 0 : Math.max(-1, Math.min(1, next))) as Level;
  return { ...mistakeOf(source, given), level };
}

const HOW_HARD: Record<Level, string> = {
  0: "Exactly as hard as the original.",
  1: "One step harder than the original: the student has just got one like it right. Keep the one idea and its deciding step, and make the way there less open: one more step, a less direct wording, a closer wrong choice, or numbers that are less friendly. Never harder by being longer, by a trick in the wording, or by needing another skill.",
  [-1]: "One step simpler than the original: the student has now missed this more than once. Keep the deciding step, the one their mistake happens at, and clear away what stands around it: a step fewer before it, plainer numbers, more familiar words, or clues that stand closer together. The deciding step itself stays theirs to do.",
};

/** What the writer and the judge are both told of it, beside the original. */
export const askedFor = (aim: Aim): string =>
  `<asked_for>\nHow hard: ${HOW_HARD[aim.level]}\nThe student's mistake: ${aim.mistake ?? "none is given."}\n</asked_for>`;

export const WANTED: Record<Level, "easier" | "same" | "harder"> = {
  [-1]: "easier",
  0: "same",
  1: "harder",
};
