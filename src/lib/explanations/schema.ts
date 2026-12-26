/*
 * An explanation in parts (founder, 2026-12-22): short to read, with the full step by step under it.
 * A question written with this shape gets its layout exactly; the bank's plain text is read into the
 * same view by ./from-text.ts. It is stored in quiz_questions.explanation_parts and reaches a student
 * only with the review, never before answering.
 *
 * STABLE: new questions (the bank, the generator, a remix) are written to this. Add only optional
 * fields; never rename or tighten one.
 *
 * How to write one, in short (the whole guide is scripts/bank/prompts/explanation-style.md):
 *   - plain words, short sentences, math between \( and \);
 *   - never name a choice by its letter in any text (choices are shuffled on screen). `wrong` is the
 *     one place that uses letters: the question's own, which the screen moves to where they are shown;
 *   - every quote in `marks` is copied from the passage exactly, and every number in `data` is in the
 *     table or graph.
 * ./check.ts finds what breaks these rules. Server and scripts only: student screens import types.
 */
import { z } from "zod";
import { EXPLANATION_LAYOUTS } from "./layouts";

const words = (max: number) => z.string().trim().min(1).max(max);
/** Which step (1 is the first) a mark, a number or a line belongs to: lit when that step is read. */
const step = z.number().int().min(1).max(10).nullish();

export const explanationStep = z.object({
  /** What this step does, in two to five words: "Find the clue", "Subtract 5". */
  title: words(60),
  /** One to three short sentences: what is done, and why. */
  text: words(700),
  /** Math: the line of work this step ends on, in LaTeX with no \( \) around it: "3x = 15". */
  math: words(240).nullish(),
});

export const explanationMark = z.object({
  /** Words copied exactly from the passage, the notes, either text or the question. */
  quote: words(400),
  step,
});

export const explanationDatum = z.object({
  /** The row's name as the table prints it, or the bar's or point's name on a graph. */
  row: words(120),
  /** The column's heading as the table prints it, or the group's name in a graph's key. */
  column: words(120).nullish(),
  /** The number as it is read there: "41", "3.5%". */
  value: words(40),
  step,
});

export const explanationCalculatorLine = z.object({
  /** What is typed on Karman's calculator, in LaTeX: "y=2x+3", "\\frac{3}{4}\\cdot 20". Leave it out
   *  on a line that only says what to look at. */
  line: words(200).nullish(),
  /** One short sentence: why this is typed, or what to read off the graph. */
  why: words(180),
  /** A table typed as its columns: "x_1" and its values, then "y_1" and its values. */
  table: z
    .array(z.object({ name: words(12), values: z.array(words(24)).min(1).max(20) }))
    .min(1)
    .max(4)
    .nullish(),
  /** The part of the graph to show from this line on. */
  view: z
    .object({ left: z.number(), right: z.number(), bottom: z.number(), top: z.number() })
    .refine((v) => v.right > v.left && v.top > v.bottom, "The view is inside out")
    .nullish(),
});

/** What to tell a student who gave this answer: the thinking that leads there and where it breaks,
 *  shown on their own numbers or words ("Put 9 back in: ..."). One short paragraph. */
export const explanationMissed = z.object({
  /** A choice's letter, the question's own; or a wrong answer as it is typed ("18"). */
  answer: words(40),
  text: words(420),
});

/** The explanation's figure as it stands from this step on. The last one is the finished figure, shown
 *  in the short view; each is a whole figure (figures/engine/spec.ts) in the same frame. */
export const explanationStage = z.object({
  step: z.number().int().min(1).max(10),
  figure: z.record(z.string(), z.unknown()),
});

/** A few words on one choice: "Doubles 4 instead of squaring it". */
const slip = words(140).nullish();

export const structuredExplanation = z.object({
  v: z.literal(1),
  /** Only when it should not follow from the question's skill (./layouts.ts). */
  layout: z.enum(EXPLANATION_LAYOUTS).nullish(),
  /** What settles the question, in one or two sentences: the whole explanation for a student who
   *  reads nothing else. */
  short: words(320),
  /** Grammar: the rule in one line. */
  rule: words(200).nullish(),
  /** Transitions: the two ideas in a few words each, and how the second follows the first
   *  ("contrast", "result"). Two texts: what each author says, and how they meet. */
  ideas: z.object({ first: words(160), link: words(60), second: words(160) }).nullish(),
  /** Notes: what the student in the question wants to do, in a few words. */
  goal: words(200).nullish(),
  /** The full step by step. */
  steps: z.array(explanationStep).min(1).max(8),
  /** The words that settle it, lit in the passage. */
  marks: z.array(explanationMark).max(8).default([]),
  /** The numbers that settle it, lit in the table or graph. */
  data: z.array(explanationDatum).max(8).default([]),
  /** Where each wrong choice goes wrong, in a few words, by the question's own letters. Empty for a
   *  typed answer. */
  wrong: z.object({ A: slip, B: slip, C: slip, D: slip }).default({}),
  /** What each wrong answer gets wrong, for the student who gave it. Shown only to that student. */
  missed: z.array(explanationMissed).max(6).default([]),
  /** A figure that builds as the steps are read: geometry, graphs, dots on a line. */
  stages: z.array(explanationStage).max(6).default([]),
  /** Math: the same answer on the calculator, one line at a time. Empty when typing does not help. */
  calculator: z.array(explanationCalculatorLine).max(8).default([]),
  /** Something to carry to the next question like this one. */
  tip: words(240).nullish(),
});

export type StructuredExplanation = z.infer<typeof structuredExplanation>;
/** As it may be written: the lists and `wrong` may be left out. */
export type StructuredExplanationInput = z.input<typeof structuredExplanation>;
export type ExplanationStep = z.infer<typeof explanationStep>;
export type ExplanationCalculatorLine = z.infer<typeof explanationCalculatorLine>;

/** A stored value as an explanation in parts, or null when it is not one (the plain text is then
 *  shown as it always was). */
export function parseStructured(input: unknown): StructuredExplanation | null {
  if (input === null || input === undefined) return null;
  const parsed = structuredExplanation.safeParse(input);
  return parsed.success ? parsed.data : null;
}
