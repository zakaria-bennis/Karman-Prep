// @vitest-environment jsdom
// How often the review reader asks the quiz screen beside it to draw again (launch checklist,
// "Unnecessary React re-renders removed on the heavy screens", 2026-12-10). The quiz screen is the
// student's whole quiz; before, every key typed in the note drew it again. Now it draws only when the
// question changes. QuizShell itself is replaced here by a counter, since only the asking is measured.
import { readFileSync } from "node:fs";
import { act, cleanup, fireEvent, render, screen, waitFor } from "@testing-library/react";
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

import { Panel } from "@/components/learn/quiz-shell/explain/Panel";
import { decideGenerated } from "./actions";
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

  const reader = () =>
    render(
      <ReviewReader
        skill={{ id: "s1", name: "Linear equations", section: "Math" }}
        level={null}
        byLevel={[0, 5, 0, 0, 0]}
        items={items.slice(0, 2)}
        progress={{ reviewed: 0, total: 5 }}
        batch={5}
      />
    );
  const press = (name: RegExp) =>
    act(async () => {
      const button = screen.getAllByRole("button", { name })[0];
      button.focus();
      fireEvent.click(button);
      // the second half of a double press
      fireEvent.click(button);
    });

  it("says each decision and where he is now, saves it once, and keeps the keyboard in the card", async () => {
    vi.mocked(decideGenerated).mockClear();
    reader();
    const line = screen.getByRole("status");
    expect(line).toHaveTextContent("");
    await press(/^Reject/);
    expect(line).toHaveTextContent("Rejected. Now question 2 of 2.");
    expect(decideGenerated).toHaveBeenCalledTimes(1);
    await waitFor(() =>
      expect(document.activeElement).toBe(screen.getByLabelText("Your decision"))
    );
    await press(/^Undo/);
    expect(line).toHaveTextContent("Undone. Back on question 1 of 2.");
    await waitFor(() =>
      expect(screen.getByLabelText("Your decision").contains(document.activeElement)).toBe(true)
    );
  });
});

describe("the end of the explanation", () => {
  const css = readFileSync("src/app/admin/bank/review/review.module.css", "utf8");

  it("gets as much more room as the card over it is tall", () => {
    const tall = vi.spyOn(HTMLElement.prototype, "offsetHeight", "get").mockReturnValue(250);
    const { container } = render(
      <ReviewReader
        skill={{ id: "s1", name: "Linear equations", section: "Math" }}
        level={null}
        byLevel={[0, 5, 0, 0, 0]}
        items={items}
        progress={{ reviewed: 0, total: 5 }}
        batch={5}
      />
    );
    expect((container.firstElementChild as HTMLElement).style.getPropertyValue("--card-room")).toBe(
      "290px"
    );
    tall.mockRestore();
  });

  it("in the scroller the explanation really has", () => {
    const inside =
      /\.under (\[data-explanation-panel\][^{]*) \{\s*padding-bottom: var\(--card-room/.exec(css);
    expect(inside).not.toBeNull();
    const { container } = render(
      <Panel flow={false}>
        <p>The last line.</p>
      </Panel>
    );
    const body = container.querySelector(inside![1]);
    expect(body).toHaveTextContent("The last line.");
    expect(body?.querySelector("h4")).toBeNull();
  });
});
