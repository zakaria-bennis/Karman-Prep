import { describe, expect, it } from "vitest";
import { inspectedQuestionEditSchema } from "@/app/admin/schemas";
import { catalogQuestionPayloadHash } from "@/lib/question-bank/catalog-question-scope";
import { toStudentQuizQuestion, toStudentQuizReview } from "@/lib/student-quiz-payload";
import type { QuizQuestionWithChoices } from "@/types/quiz";
import { explanationFigureSchema, parseExplanationFigure } from "./explanation-figure";

// Made-up figures (not bank content), in the question figure's own format.
const table = {
  version: "figure-spec/1",
  type: "table",
  parts: [{ kind: "table", id: "t", header: ["x", "y"], rows: [["1", "2"]] }],
  labels: [],
  marks: [],
};
const triangle = {
  version: "figure-spec/1",
  type: "geometry2d",
  parts: [
    { kind: "point", id: "A", x: 0, y: 0 },
    { kind: "point", id: "B", x: 6, y: 0 },
    { kind: "point", id: "C", x: 0, y: 8 },
    { kind: "polygon", id: "ABC", points: ["A", "B", "C"] },
  ],
  labels: [{ text: "A", on: "A" }],
  marks: [],
};

const question = (over: Partial<QuizQuestionWithChoices> = {}) =>
  ({
    id: "q1",
    node_id: null,
    question_text: "What is a made-up value of x?",
    answer_format: "multiple_choice",
    subject: "math",
    domain: "algebra",
    correct_answer: "A",
    numeric_tolerance: null,
    explanation_text: "Because it is.",
    explanation_per_choice: null,
    desmos_strategy: null,
    image_url: null,
    image_alt: null,
    figure_kind: null,
    figure_table_data: null,
    figure_chart_data: null,
    figure_geometry_data: null,
    answer_choices: [],
    ...over,
  }) as unknown as QuizQuestionWithChoices;

describe("parseExplanationFigure: what may be stored", () => {
  it("takes no figure, one figure, or a list as it was given", () => {
    expect(parseExplanationFigure(null)).toEqual({ ok: true, value: null });
    expect(parseExplanationFigure(undefined)).toEqual({ ok: true, value: null });
    expect(parseExplanationFigure(table)).toEqual({ ok: true, value: table });
    expect(parseExplanationFigure([table, triangle])).toEqual({
      ok: true,
      value: [table, triangle],
    });
  });

  it("refuses anything the figure engine would not draw, whole", () => {
    for (const bad of [
      "a picture",
      {},
      [],
      { ...table, type: "hologram" },
      { ...triangle, labels: [{ text: "Z", on: "no-such-part" }] },
      [table, { ...table, version: "figure-spec/0" }],
    ]) {
      expect(parseExplanationFigure(bad).ok).toBe(false);
    }
  });

  it("names the figure of a list that is wrong", () => {
    const parsed = parseExplanationFigure([table, { ...table, type: "hologram" }]);
    expect(parsed.ok ? [] : parsed.errors).toEqual([expect.stringMatching(/^figure 2: /)]);
  });
});

describe("the admin edit's check", () => {
  it("lets a valid figure and a removal through, and stops an invalid one", () => {
    expect(explanationFigureSchema.safeParse(triangle).success).toBe(true);
    const edit = (explanation_figure: unknown) =>
      inspectedQuestionEditSchema.safeParse({ questionId: "q1", was: {}, explanation_figure })
        .success;
    expect(edit(table)).toBe(true);
    expect(edit(null)).toBe(true);
    expect(edit({ type: "table" })).toBe(false);
    // an edit that does not name the figure is still valid
    expect(inspectedQuestionEditSchema.safeParse({ questionId: "q1", was: {} }).success).toBe(true);
  });
});

describe("what a student is sent", () => {
  it("never sends the explanation's figure with the question, only with the review", () => {
    const q = question({ explanation_figure: table });
    expect("explanation_figure" in toStudentQuizQuestion(q)).toBe(false);
    expect(toStudentQuizReview(q, true, "A").explanation_figure).toEqual(table);
  });

  it("sends a review without the key when the question has no explanation figure", () => {
    for (const q of [question(), question({ explanation_figure: null })])
      expect("explanation_figure" in toStudentQuizReview(q, false, "B")).toBe(false);
  });

  it("seals the figure, and leaves every other question's seal unchanged", () => {
    const plain = catalogQuestionPayloadHash(question());
    expect(catalogQuestionPayloadHash(question({ explanation_figure: null }))).toBe(plain);
    const sealed = catalogQuestionPayloadHash(question({ explanation_figure: table }));
    expect(sealed).not.toBe(plain);
    expect(catalogQuestionPayloadHash(question({ explanation_figure: triangle }))).not.toBe(sealed);
  });
});
