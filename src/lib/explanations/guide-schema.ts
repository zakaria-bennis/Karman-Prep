/*
 * An explanation as it is written and kept: version 2 of quiz_questions.explanation_parts (founder,
 * 2026-12-23). What each part means is in ./guide.ts; how to write one is
 * scripts/bank/prompts/explanation-style.md. It reaches a student only with the review.
 *
 * STABLE: add only optional fields; never rename or tighten one.
 *
 * Choices are named by the question's own letters ("choice B", "choices A, B, and D"): the screen moves
 * every letter to where its choice is shown (src/lib/quiz/shuffle.ts). ./guide-check.ts finds what no shape
 * can hold. Server and scripts only: student screens import types.
 */
import { z } from "zod";
import { explanationCalculatorLine, explanationStage } from "./schema";

const words = (max: number) => z.string().trim().min(1).max(max);
const id = z.string().regex(/^[a-z][a-z0-9]{0,15}$/i);
const letter = z.enum(["A", "B", "C", "D"]);
const tone = z.union([z.literal(1), z.literal(2), z.literal(3), z.enum(["no", "good", "bad"])]);
const kinds = z.partialRecord(letter, words(24));

export const guidePart = z.union([
  z.strictObject({
    /** "text" is wherever the words stand: the passage, either text, the notes, the question. */
    in: z.enum(["text", "text1", "text2", "question", "A", "B", "C", "D"]),
    words: words(700),
  }),
  z.strictObject({ row: words(120), column: words(120).nullable(), value: words(40) }),
]);

const light = {
  tint: z.record(id, tone).optional(),
  gray: z.array(id).max(12).optional(),
  labels: z.record(id, words(24)).optional(),
  fill: words(320).optional(),
  front: z.strictObject({ word: words(24), at: id, lower: z.boolean().optional() }).optional(),
  without: words(24).optional(),
  comma: z.boolean().optional(),
  kinds: kinds.optional(),
};

export const guideSchema = z.strictObject({
  v: z.literal(2),
  parts: z.record(id, guidePart).default({}),
  /** Why each wrong answer is wrong; `answer` is a letter, or a wrong answer as it is typed. */
  wrong: z.array(z.strictObject({ answer: words(40), say: words(600), ...light })).max(8),
  steps: z
    .array(
      z.strictObject({
        lead: words(70).optional(),
        math: words(320).optional(),
        say: words(700),
        out: z.array(letter).max(3).optional(),
        ...light,
      })
    )
    .min(1)
    .max(7),
  next: words(420),
  kinds: kinds.optional(),
  meanings: z
    .array(z.strictObject({ word: words(40), means: words(140) }))
    .max(12)
    .optional(),
  calculator: z
    .array(
      explanationCalculatorLine.extend({
        why: words(320),
        fit: words(40).optional(),
        point: z.tuple([z.number(), z.number()]).optional(),
        first: z.boolean().optional(),
        slider: z
          .object({ min: z.number(), max: z.number(), step: z.number().positive() })
          .optional(),
        slide: z.number().optional(),
        tint: z.record(id, tone).optional(),
      })
    )
    .max(8)
    .optional(),
  stages: z.array(explanationStage).max(6).optional(),
  /** What a student can open before answering, one at a time (../hints/hints.ts). Each lights its own
   *  words of the passage or the question, never a choice. */
  hints: z
    .array(z.strictObject({ say: words(260), spots: z.array(guidePart).max(4) }))
    .min(1)
    .max(3)
    .optional(),
});

export type WrittenGuide = z.infer<typeof guideSchema>;
