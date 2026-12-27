import { describe, expect, it } from "vitest";
import { guideFor } from "@/lib/explanations/guide";
import { guideProblems } from "@/lib/explanations/guide-check";
import { FREE_ANSWER, FREE_QUESTION, reviewFree } from "./question";

describe("the free test page's question", () => {
  it("passes every check a bank explanation goes through", () =>
    expect(guideProblems(FREE_QUESTION, FREE_ANSWER, reviewFree("A").explanation_parts)).toEqual(
      []
    ));

  it("has the answer the table leads to, and no other choice works", () => {
    const rows = FREE_QUESTION.figure_table_data!.rows.map((r) => r.map(Number));
    // f(x) = g(x) + 4x through three points, then its lowest value
    const [[x1, y1], [x2, y2], [x3, y3]] = rows.map(([x, g]) => [x, g + 4 * x]);
    const s = (y2 - y1) / (x2 - x1);
    const a = ((y3 - y2) / (x3 - x2) - s) / (x3 - x1);
    const b = s - a * (x1 + x2);
    const c = y1 - a * x1 ** 2 - b * x1;
    const k = c - b ** 2 / (4 * a);
    const right = FREE_QUESTION.answer_choices.filter(
      (o) => Number(o.choice_text.replace(/[^\d-]/g, "")) === k
    );
    expect(right.map((o) => o.letter)).toEqual([FREE_ANSWER]);
  });

  it("explains every answer a student can give", () => {
    for (const { letter } of FREE_QUESTION.answer_choices)
      expect(guideFor(FREE_QUESTION, reviewFree(letter)), letter).toBeTruthy();
    expect(reviewFree(FREE_ANSWER).isCorrect).toBe(true);
    expect(reviewFree("A").isCorrect).toBe(false);
  });
});
