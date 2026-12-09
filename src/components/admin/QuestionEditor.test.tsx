// @vitest-environment jsdom
// A failed delete in the curriculum editor says so with the admin portal's failure line, and the
// question comes back. The action is a mock that fails: no question is touched by this test.
import { fireEvent, render, screen } from "@testing-library/react";
import { beforeEach, describe, expect, it, vi } from "vitest";

const a = vi.hoisted(() => ({
  actionDeleteQuestion: vi.fn(),
  actionReorderQuestions: vi.fn(),
  actionUpdateQuestionDifficulty: vi.fn(),
}));
vi.mock("@/app/admin/actions", () => a);
vi.mock("./question-editor/AddQuestionForm", () => ({ AddQuestionForm: () => null }));
vi.mock("./question-editor/TabsView", () => ({ TabsView: () => null }));
vi.mock("./question-editor/QuestionCard", () => ({
  QuestionCard: (p: { question: { id: string }; onDelete: () => void }) => (
    <button onClick={p.onDelete}>delete {p.question.id}</button>
  ),
}));

import QuestionEditor from "./QuestionEditor";
import type { QuizQuestionWithChoices } from "@/types/quiz";

const q = {
  id: "q1",
  difficulty: "foundational",
  answer_choices: [],
} as unknown as QuizQuestionWithChoices;

beforeEach(() => {
  a.actionDeleteQuestion.mockReset().mockRejectedValue(new Error("db down"));
  vi.spyOn(window, "confirm").mockReturnValue(true);
  vi.spyOn(console, "error").mockImplementation(() => {});
});

describe("question editor", () => {
  it("says a failed delete did not go through, and keeps the question", async () => {
    render(
      <QuestionEditor
        nodeId="n1"
        subject={"math" as never}
        topicCluster="t"
        initialQuestions={[q]}
      />
    );
    fireEvent.click(screen.getByText("delete q1"));
    expect(await screen.findByRole("alert")).toHaveTextContent(
      "That did not go through. Try again."
    );
    expect(screen.getByText("delete q1")).toBeInTheDocument();
  });
});
