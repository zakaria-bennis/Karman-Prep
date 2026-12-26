/*
 * A remix (founder, 2026-12-22): a new question made from one the student missed, testing the same idea,
 * with its own explanation. This is what the writer hands back, before any check. It is
 * flat text on purpose: figures come as JSON in a string, and are read by the figure engine's own strict
 * schema (check.ts), which knows far more about a figure than an output schema can say.
 */
import { z } from "zod";

export const LETTERS = ["A", "B", "C", "D"] as const;
export type Letter = (typeof LETTERS)[number];

export const remixDraft = z.object({
  plan: z.object({
    /** The one idea the original tests, and the steps to its answer. */
    tests: z.string(),
    /** What makes the original as hard as it is, and how the new one keeps it. */
    difficulty: z.string(),
  }),
  passage_intro: z.string(),
  passage: z.string(),
  passage_a: z.string(),
  passage_b: z.string(),
  question: z.string(),
  /** Four for multiple choice; none for a typed answer. */
  choices: z.array(
    z.object({ letter: z.enum(LETTERS), text: z.string(), figure_json: z.string() })
  ),
  /** The right letter, or the typed answer. */
  answer: z.string(),
  /** Typed answers only: every other form that must be marked right ("0.75", "3/4"). */
  also_right: z.array(z.string()),
  /** "" when the original has no figure; else one FigureSpec, or a list of them. */
  figure_json: z.string(),
  hint: z.string(),
  /** The parts of src/lib/explanations/schema.ts, flat: "", 0 or [] where there is nothing to say. */
  explanation: z.object({
    short: z.string(),
    rule: z.string(),
    goal: z.string(),
    ideas: z.object({ first: z.string(), link: z.string(), second: z.string() }),
    steps: z.array(z.object({ title: z.string(), text: z.string(), math: z.string() })),
    marks: z.array(z.object({ quote: z.string(), step: z.number() })),
    data: z.array(
      z.object({ row: z.string(), column: z.string(), value: z.string(), step: z.number() })
    ),
    wrong: z.array(z.object({ letter: z.enum(LETTERS), why: z.string() })),
    /** `view`: left, right, bottom, top of the graph to show from this line on; [] to leave it. */
    calculator: z.array(z.object({ line: z.string(), why: z.string(), view: z.array(z.number()) })),
    tip: z.string(),
  }),
});
export type RemixDraft = z.infer<typeof remixDraft>;

/** A second reader solves the new question without seeing its answer. */
export const blindSolve = z.object({
  work: z.string(),
  /** The letter, or the typed answer. */
  answer: z.string(),
  /** Every other answer a careful expert could defend; empty when there is none. */
  also_defensible: z.array(z.string()),
  /** Anything wrong with the question itself: a missing fact, a figure that disagrees, a slip. */
  problems: z.array(z.string()),
});
export type BlindSolve = z.infer<typeof blindSolve>;

/** A third sets the new question beside the original. */
export const sideBySide = z.object({
  same_idea: z.boolean(),
  /** Whoever still makes the student's mistake lands on a wrong answer here too. */
  same_trap: z.boolean(),
  difficulty: z.enum(["much easier", "easier", "same", "harder", "much harder"]),
  too_close: z.boolean(),
  explanation_right: z.boolean(),
  problems: z.array(z.string()),
});
export type SideBySide = z.infer<typeof sideBySide>;
