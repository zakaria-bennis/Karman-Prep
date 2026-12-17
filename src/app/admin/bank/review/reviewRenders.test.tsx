// @vitest-environment jsdom
// How often the review reader asks the quiz screen beside it to draw again (launch checklist,
// "Unnecessary React re-renders removed on the heavy screens", 2026-12-10). The quiz screen is the
// student's whole quiz; before, every key typed in the note drew it again. Now it draws only when the
// question changes. QuizShell itself is replaced here by a counter, since only the asking is measured.
import { act, cleanup, fireEvent, render, screen } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";
import type { StudentQuizQuestion, StudentQuizReview } from "@/types/quiz";

const shell = vi.hoisted(() => ({ drawn: 0, index: -1 }));

vi.mock("next/navigation", () => {
  const router = { push: vi.fn(), refresh: vi.fn() };
  return { useRouter: () => router };
});
vi.mock("./actions", () => ({
  decideGenerated: vi.fn(async () => ({ ok: true })),
  undoDecision: vi.fn(async () => ({ ok: true })),
}));
vi.mock("@/components/learn/quiz-shell/QuizShell", () => ({
  QuizShell: ({ index }: { index: number }) => {
    shell.drawn++;
    shell.index = index;
    return <div>quiz</div>;
  },
}));

import ReviewReader from "./ReviewReader";

const items = Array.from({ length: 5 }, (_, i) => ({
  question: { id: `g${i}` } as StudentQuizQuestion,
  review: { correct_answer: "A" } as StudentQuizReview,
  level: 2,
}));

afterEach(cleanup);

describe("the review reader", () => {
  it("typing a note does not draw the quiz screen again", () => {
    render(
      <ReviewReader
        skill={{ id: "s1", name: "Linear equations", section: "Math" }}
        level={null}
        byLevel={[0, 5, 0, 0, 0]}
        items={items}
        progress={{ reviewed: 0, total: 5 }}
        batch={5}
      />
    );
    shell.drawn = 0;
    act(() => void fireEvent.keyDown(window, { key: "n" }));
    const note = screen.getByRole("textbox", { name: "Note" });
    const words = "the graph label is wrong";
    for (let n = 1; n <= words.length; n++) {
      act(() => void fireEvent.change(note, { target: { value: words.slice(0, n) } }));
    }
    console.info(`note of ${words.length} keys: quiz screen drawn ${shell.drawn} times`);
    expect(shell.drawn).toBe(0);
  });

  it("a press on 1 still carries the quiz screen to the next question", async () => {
    render(
      <ReviewReader
        skill={{ id: "s1", name: "Linear equations", section: "Math" }}
        level={null}
        byLevel={[0, 5, 0, 0, 0]}
        items={items}
        progress={{ reviewed: 0, total: 5 }}
        batch={5}
      />
    );
    expect(shell.index).toBe(0);
    await act(async () => void fireEvent.keyDown(window, { key: "1" }));
    expect(shell.index).toBe(1);
  });
});
