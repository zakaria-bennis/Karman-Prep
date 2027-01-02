// @vitest-environment jsdom
// A table typed in a question's words is drawn as one in the curriculum editor, not as lines and bars.
import { render, screen } from "@testing-library/react";
import { expect, it, vi } from "vitest";

vi.mock("@/app/admin/actions", () => ({}));
vi.mock("@/app/admin/_portal/sure", () => ({ useSure: () => ({ sure: vi.fn(), sheet: null }) }));
import { QuestionCard } from "./QuestionCard";

it("draws the table of a question, and its words around it", () => {
  const { container } = render(
    <QuestionCard
      question={
        {
          id: "q",
          question_text:
            "Three values of f.\n\n| x | f(x) |\n|---|---|\n| 0 | 12 |\n| 1 | 22 |\nWhich is f?",
          answer_choices: [],
        } as never
      }
      questionNumber={3}
      nodeId="n"
      onLevelChange={() => {}}
      onDelete={() => {}}
      onImageChanged={() => {}}
    />
  );
  expect(screen.getAllByRole("columnheader").map((c) => c.textContent)).toEqual(["x", "f(x)"]);
  expect(screen.getAllByRole("cell").map((c) => c.textContent)).toEqual(["0", "12", "1", "22"]);
  expect(container.textContent).not.toContain("|");
  expect(screen.getByText("Which is f?")).toBeInTheDocument();
});
