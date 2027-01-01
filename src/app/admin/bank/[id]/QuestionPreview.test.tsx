// @vitest-environment jsdom
// The flag form lies over the explanation it is about, so it is one line to choose, one to write and its buttons.
import { fireEvent, render, screen } from "@testing-library/react";
import { expect, it, vi } from "vitest";

vi.mock("server-only", () => ({}));
vi.mock("next/navigation", () => ({ useRouter: () => ({ push: vi.fn(), refresh: vi.fn() }) }));
vi.mock("../actions", () => ({ flagQuestion: vi.fn(), resolveFlag: vi.fn() }));
vi.mock("@/components/learn/quiz-shell/QuizShell", () => ({ QuizShell: () => <div>quiz</div> }));
import QuestionPreview from "./QuestionPreview";

it("gives the open form the card alone, one line tall", () => {
  render(
    <QuestionPreview
      question={{ id: "q1", subject: "math" } as never}
      review={{ correct_answer: "A" } as never}
      facts={["Linear equations", "Level 2"]}
      flags={[{ id: "f1", label: "Wrong answer", note: null }]}
      reasons={[{ value: "wrong_answer", label: "The answer is wrong" }]}
    />
  );
  expect(screen.getByText("Linear equations")).toBeTruthy();
  fireEvent.click(screen.getByRole("button", { name: /Flag/ }));
  expect(screen.queryByText("Linear equations")).toBeNull();
  expect(screen.queryByText("Wrong answer")).toBeNull();
  expect(screen.getByRole("textbox")).toHaveAttribute("rows", "1");
  expect(document.activeElement).toBe(screen.getByRole("combobox"));
});
