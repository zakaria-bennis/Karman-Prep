// @vitest-environment jsdom
// The flag form lies over the explanation it is about, so it is one line to choose, one to write and its buttons.
import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import { afterEach, beforeEach, expect, it, vi } from "vitest";

vi.mock("server-only", () => ({}));
vi.mock("next/navigation", () => ({ useRouter: () => ({ push: vi.fn(), refresh: vi.fn() }) }));
vi.mock("../actions", () => ({ flagQuestion: vi.fn(), resolveFlag: vi.fn() }));
vi.mock("@/components/learn/quiz-shell/QuizShell", () => ({ QuizShell: () => <div>quiz</div> }));
import QuestionPreview from "./QuestionPreview";

beforeEach(() => window.sessionStorage.clear());
afterEach(cleanup);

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

it("keeps a half-written flag for its own question", () => {
  const open = (id: string) => {
    cleanup();
    render(
      <QuestionPreview
        question={{ id, subject: "math" } as never}
        review={{ correct_answer: "A" } as never}
        facts={["Linear equations", "Level 2"]}
        flags={[]}
        reasons={[{ value: "wrong_answer", label: "The answer is wrong" }]}
      />
    );
    fireEvent.click(screen.getByRole("button", { name: "Flag for fixing" }));
  };
  open("q1");
  fireEvent.change(screen.getByLabelText("Note"), { target: { value: "B is right too" } });
  fireEvent.change(screen.getByLabelText("What is wrong"), { target: { value: "wrong_answer" } });
  open("q2");
  expect(screen.getByLabelText("Note")).toHaveValue("");
  open("q1");
  expect(screen.getByLabelText("Note")).toHaveValue("B is right too");
  expect(screen.getByLabelText("What is wrong")).toHaveValue("wrong_answer");
});
