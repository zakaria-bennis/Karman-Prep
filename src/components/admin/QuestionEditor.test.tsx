// @vitest-environment jsdom
// A failed delete in the curriculum editor says so with the admin portal's failure line, and the
// question comes back. The action is a mock that fails: no question is touched by this test.
import { fireEvent, render, screen } from "@testing-library/react";
import { beforeEach, describe, expect, it, vi } from "vitest";

const a = vi.hoisted(() => ({
  actionDeleteQuestion: vi.fn(),
  actionReorderQuestions: vi.fn(),
  actionUpdateQuestionDifficultyLevel: vi.fn(),
}));
vi.mock("@/app/admin/actions", () => a);
vi.mock("./question-editor/AddQuestionForm", () => ({ AddQuestionForm: () => null }));
vi.mock("./question-editor/TabsView", () => ({ TabsView: () => null }));
vi.mock("./question-editor/QuestionCard", () => ({
  QuestionCard: (p: {
    question: { id: string; difficulty: string };
    onDelete: () => void;
    onLevelChange: (level: number) => void;
  }) => (
    <>
      <button onClick={p.onDelete}>delete {p.question.id}</button>
      <button onClick={() => p.onLevelChange(7)}>{p.question.difficulty}</button>
    </>
  ),
}));

import QuestionEditor from "./QuestionEditor";
import { sayYes } from "@/app/admin/_portal/__tests__/say-yes";
import type { QuizQuestionWithChoices } from "@/types/quiz";

const q = {
  id: "q1",
  difficulty: "foundational",
  answer_choices: [],
} as unknown as QuizQuestionWithChoices;

beforeEach(() => {
  a.actionDeleteQuestion.mockReset().mockRejectedValue(new Error("db down"));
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
    await sayYes("Delete this question?", "Delete it");
    expect(await screen.findByRole("alert")).toHaveTextContent(
      "That did not go through. Try again."
    );
    expect(screen.getByText("delete q1")).toBeInTheDocument();
  });

  it.each([
    [["q1"], "Archived. Students have answered it.", false],
    [[], "It stays. It is in a practice exam.", true],
  ])("says what became of it, and keeps one that stays", async (done, say, kept) => {
    a.actionDeleteQuestion.mockResolvedValue({ done, say });
    render(
      <QuestionEditor
        nodeId="n1"
        subject={"math" as never}
        topicCluster="t"
        initialQuestions={[q]}
      />
    );
    fireEvent.click(screen.getByText("delete q1"));
    await sayYes("Delete this question?", "Delete it");
    expect(await screen.findByText(say)).toHaveAttribute("role", "status");
    expect(screen.queryByText("delete q1") !== null).toBe(kept);
  });

  it("says a level that was not saved, and puts the old one back", async () => {
    a.actionUpdateQuestionDifficultyLevel.mockRejectedValue(new Error("db down"));
    render(
      <QuestionEditor
        nodeId="n1"
        subject={"math" as never}
        topicCluster="t"
        initialQuestions={[q]}
      />
    );
    fireEvent.click(screen.getByText("foundational"));
    expect(await screen.findByRole("alert")).toHaveTextContent("That did not go through.");
    expect(screen.getByText("foundational")).toBeInTheDocument();
  });
});
