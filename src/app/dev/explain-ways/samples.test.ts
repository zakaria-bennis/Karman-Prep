import { describe, expect, it } from "vitest";
import { guideProblems, guideWords } from "@/lib/explanations/guide-check";
import { guideFor, readGuide, uncolored } from "@/lib/explanations/guide";
import { guideSchema, type WrittenGuide } from "@/lib/explanations/guide-schema";
import { shuffleQuestion, reviewForDisplay } from "@/lib/quiz/shuffle";
import { AGAIN, GUIDES, questionOf, type GuideSample } from "./samples";

const all: [string, GuideSample][] = [
  ...Object.entries(GUIDES),
  ...Object.entries(AGAIN).map(([k, s]): [string, GuideSample] => [`${k} again`, s]),
];

describe.each(all)("%s", (name, s) => {
  const q = questionOf(`sample-${name}`, s);
  it("passes every check a written explanation goes through", () =>
    expect(guideProblems(q, s.correct, s.guide)).toEqual([]));

  it("reads in full sentences", () => {
    const g = guideSchema.parse(s.guide) as WrittenGuide;
    const lengths = guideWords(g)
      .flatMap(([, t]) => uncolored(t).split(/(?<=[.?!]”?)\s+(?=[A-Z“])/))
      .map((x) => x.split(/\s+/).length);
    const average = lengths.reduce((a, b) => a + b, 0) / lengths.length;
    expect(average).toBeGreaterThanOrEqual(g.steps.some((x) => x.math) ? 10 : 13);
  });

  it("follows its choices when they are shuffled", () => {
    const review = {
      correct_answer: s.correct,
      numeric_tolerance: null,
      explanation_text: "",
      explanation_per_choice: null,
      desmos_strategy: null,
      explanation_parts: s.guide,
      isCorrect: false,
      studentAnswer: s.picked,
    };
    for (const seed of ["one", "two", "three"]) {
      const { question, map } = shuffleQuestion(q, seed);
      const shown = reviewForDisplay(review, map);
      // the same explanation of the same words, whatever their letters are now
      expect(guideProblems(question, shown.correct_answer, shown.explanation_parts)).toEqual([]);
      const was = readGuide(s.guide)!;
      const now = guideFor(question, shown)!;
      const words = (g: typeof was, of: typeof q) =>
        Object.fromEntries(
          Object.keys(g.wrong).map((l) => [
            of.answer_choices.find((c) => c.letter === l)?.choice_text,
            uncolored(g.wrong[l].say).replace(
              /\b(hoices? )[A-D](?:, [A-D])*(?:,? and [A-D])?/g,
              "$1"
            ),
          ])
        );
      const bare = (x: Record<string, string>) =>
        Object.fromEntries(Object.entries(x).map(([k, v]) => [k, v.replace(/\b[A-D]\b/g, "_")]));
      expect(bare(words(now, question))).toEqual(bare(words(was, q)));
    }
  });
});
