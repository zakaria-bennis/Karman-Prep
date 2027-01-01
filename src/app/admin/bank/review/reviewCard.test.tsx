// @vitest-environment jsdom
// The small card of the review reader: it counts the question on the screen, and its note can be put away.
import { readFileSync } from "node:fs";
import { act, cleanup, fireEvent, render, screen } from "@testing-library/react";
import { afterEach, beforeEach, expect, it, vi } from "vitest";
import type { StudentQuizQuestion, StudentQuizReview } from "@/types/quiz";

vi.mock("next/navigation", () => {
  const router = { push: vi.fn(), refresh: vi.fn() };
  return { useRouter: () => router };
});
vi.mock("./actions", () => ({ decideGenerated: vi.fn(), undoDecision: vi.fn() }));
vi.mock("@/components/learn/quiz-shell/QuizShell", () => ({
  QuizShell: (p: { onNavigate: (i: number) => void }) => (
    <>
      <button onClick={() => p.onNavigate(3)}>to the fourth</button>
      <button onClick={() => p.onNavigate(0)}>to the first</button>
    </>
  ),
}));
import ReviewReader from "./ReviewReader";

beforeEach(() => {
  window.sessionStorage.clear();
  render(
    <ReviewReader
      skill={{ id: "s1", name: "Lines", section: "Math" }}
      level={null}
      byLevel={[0, 5, 0, 0, 0]}
      items={Array.from({ length: 5 }, (_, i) => ({
        question: { id: `g${i}` } as StudentQuizQuestion,
        review: { correct_answer: "A" } as StudentQuizReview,
        level: 2,
      }))}
      progress={{ reviewed: 0, total: 5 }}
      batch={5}
    />
  );
});
afterEach(cleanup);
const card = () => screen.getByLabelText("Your decision");
const press = (name: string) => fireEvent.click(screen.getByRole("button", { name }));
const note = () => screen.queryByRole("textbox", { name: "Note" });

it("says the number of the question on the screen, not of the ones decided", async () => {
  expect(card()).toHaveTextContent("1 of 5 here");
  await act(async () => void fireEvent.click(screen.getByText("to the fourth")));
  expect(await screen.findByText(/4 of 5 here/)).toBeTruthy();
});

it.each([
  ["Cancel", "the label", () => press("Cancel the note")],
  ["Esc", "", () => fireEvent.keyDown(note()!, { key: "Escape" })],
])("%s puts the note away, and nothing behind it hears the key", (_, words, close) => {
  press("Add a note");
  fireEvent.change(note()!, { target: { value: words } });
  expect(card()).toHaveAttribute("data-noting");
  const behind = vi.fn();
  document.addEventListener("keydown", behind);
  act(() => void close());
  document.removeEventListener("keydown", behind);
  expect(note()).toBeNull();
  expect(card()).not.toHaveAttribute("data-noting");
  expect(behind).not.toHaveBeenCalled();
});

it("keeps a note that was typed: Esc only steps out of it, and its question has it again", async () => {
  press("Add a note");
  fireEvent.change(note()!, { target: { value: "the label" } });
  fireEvent.keyDown(note()!, { key: "Escape" });
  expect(note()).toHaveValue("the label");
  expect(document.activeElement).toBe(card());
  await act(async () => void fireEvent.click(screen.getByText("to the fourth")));
  await screen.findByText(/4 of 5 here/);
  expect(note()).toBeNull();
  await act(async () => void fireEvent.click(screen.getByText("to the first")));
  await screen.findByText(/1 of 5 here/);
  expect(note()).toHaveValue("the label");
});

it("leaves a phone its explanation while a note is written", () => {
  const css = readFileSync("src/app/admin/bank/review/review.module.css", "utf8");
  const small = /@media \(max-width: 1099px\) \{\s*\.card\[data-noting\][\s\S]*?\n\}/.exec(css);
  expect(small?.[0]).toMatch(/> \.top,[\s\S]*display: none/);
});
