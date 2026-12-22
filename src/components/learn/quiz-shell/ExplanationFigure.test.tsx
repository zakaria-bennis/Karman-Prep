// @vitest-environment jsdom
import { render, waitFor } from "@testing-library/react";
import { describe, expect, it } from "vitest";
import type { StudentQuizQuestion, StudentQuizReview } from "@/types/quiz";
import { Explanation } from "./Explanation";
import { ExplanationFigure } from "./ExplanationFigure";

// A made-up table (not bank content) in the question figure's own format.
const table = {
  version: "figure-spec/1",
  type: "table",
  parts: [{ kind: "table", id: "t", header: ["n", "n^2"], rows: [["3", "9"]] }],
  labels: [],
  marks: [],
};
const q = {
  id: "q1",
  subject: "math",
  answer_format: "multiple_choice",
  answer_choices: [],
} as unknown as StudentQuizQuestion;
const review = (over: Partial<StudentQuizReview> = {}): StudentQuizReview => ({
  correct_answer: "A",
  numeric_tolerance: null,
  explanation_text: "A made-up reason.",
  explanation_per_choice: null,
  desmos_strategy: null,
  isCorrect: false,
  studentAnswer: "B",
  ...over,
});

describe("ExplanationFigure", () => {
  it("draws the figure with the figure engine, a caret power raised", async () => {
    const { container } = render(<ExplanationFigure spec={table} />);
    await waitFor(() => expect(container.querySelector("table")).not.toBeNull(), { timeout: 4000 });
    expect(container.querySelector("[data-explanation-figure]")).not.toBeNull();
    expect(container.textContent).toContain("n²");
    expect(container.textContent).not.toContain("^");
  });

  it("draws nothing, and keeps no room, without a figure or for something that is not one", () => {
    for (const spec of [undefined, null, "a picture", {}, [], { type: "hologram" }]) {
      const { container } = render(<ExplanationFigure spec={spec} />);
      expect(container.innerHTML).toBe("");
    }
  });
});

describe("Explanation", () => {
  it("is the same markup as before for a review with no explanation figure", () => {
    const plain = render(<Explanation q={q} review={review()} />).container.innerHTML;
    const none = render(<Explanation q={q} review={review({ explanation_figure: null })} />)
      .container.innerHTML;
    expect(none).toBe(plain);
    expect(plain).not.toContain("data-explanation-figure");
  });

  it("puts the figure under the title and above the words", async () => {
    const { container } = render(
      <Explanation q={q} review={review({ explanation_figure: table })} />
    );
    await waitFor(() => expect(container.querySelector("table")).not.toBeNull(), { timeout: 4000 });
    const section = container.querySelector("section")!;
    expect(section.children[0].tagName).toBe("H3");
    const [figure, words] = section.children[1].children;
    expect(figure.hasAttribute("data-explanation-figure")).toBe(true);
    expect(words.textContent).toContain("A made-up reason.");
  });
});
