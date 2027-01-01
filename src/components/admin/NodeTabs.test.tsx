// @vitest-environment jsdom
// A lesson's editor by keyboard and by ear: which part is open, what each control is for, and the order of the
// questions changed without dragging.
import { cleanup, fireEvent, render, screen, waitFor } from "@testing-library/react";
import { afterEach, beforeEach, expect, it, vi } from "vitest";

const a = vi.hoisted(() => ({
  actionDeleteQuestion: vi.fn(),
  actionReorderQuestions: vi.fn(),
  actionUpdateQuestionDifficultyLevel: vi.fn(),
}));
vi.mock("@/app/admin/actions", () => a);
vi.mock("./question-editor/AddQuestionForm", () => ({ AddQuestionForm: () => null }));
vi.mock("./TextbookEditor", () => ({ default: () => null }));
vi.mock("./VideoUploader", () => ({ default: () => null }));
vi.mock("./BulkImportPanel", () => ({ default: () => null }));
import NodeTabs from "./NodeTabs";
import type { QuizQuestionWithChoices } from "@/types/quiz";

const questions = ["q1", "q2", "q3"].map((id) => ({
  id,
  question_text: `About ${id}`,
  difficulty: "foundational",
  difficulty_level: 1,
  answer_choices: [],
  flag_count: 0,
})) as unknown as QuizQuestionWithChoices[];

beforeEach(() => {
  a.actionReorderQuestions.mockReset().mockResolvedValue(undefined);
  vi.spyOn(console, "error").mockImplementation(() => {});
  render(
    <NodeTabs
      nodeId="n1"
      subject={"math" as never}
      topicCluster="t"
      initialTab="questions"
      initialQuestions={questions}
      initialTextbook=""
      initialVideoUrl={null}
      initialVideoStoragePath={null}
      initialVideoDuration={null}
    />
  );
});
afterEach(cleanup);
const button = (name: string | RegExp) => screen.getByRole("button", { name });
const order = () => screen.getAllByText(/^About q/).map((el) => el.textContent?.slice(-2));

it("marks the part that is open, in the look the portal gives a chosen one", () => {
  expect(button(/^Questions/)).toHaveAttribute("aria-current", "page");
  fireEvent.click(button("Textbook"));
  expect(button("Textbook")).toHaveAttribute("aria-current", "page");
  expect(button("Textbook")).toHaveClass("wb-tab");
  expect(button(/^Questions/)).not.toHaveAttribute("aria-current");
});

it("names every control of a question", () => {
  expect(screen.getByRole("combobox", { name: "Level of question 2" })).toBeTruthy();
  expect(button("Details of question 2")).toHaveAttribute("aria-expanded", "false");
  for (const b of screen.getAllByRole("button")) expect(b).toHaveAccessibleName();
});

it("moves a question by its arrows, keeps the keyboard on the arrow and says the new place", async () => {
  const up = button("Move question 3 up");
  up.focus();
  fireEvent.click(up);
  expect(order()).toEqual(["q1", "q3", "q2"]);
  expect(screen.getByText("Question 3 is now number 2 of 3.")).toHaveAttribute("role", "status");
  await waitFor(() => expect(document.activeElement).toBe(button("Move question 2 up")));
  expect(a.actionReorderQuestions).toHaveBeenCalledWith(["q1", "q3", "q2"], "n1");
  // down: here the card itself is the one the page lifts and puts back, and the keyboard stays on it
  const down = button("Move question 1 down");
  down.focus();
  fireEvent.click(down);
  expect(order()).toEqual(["q3", "q1", "q2"]);
  expect(document.activeElement).toBe(button("Move question 2 down"));
  expect(button("Move question 1 up")).toHaveAttribute("aria-disabled", "true");
  fireEvent.click(button("Move question 1 up"));
  expect(a.actionReorderQuestions).toHaveBeenCalledTimes(2);
});

it("puts the order back and says so when it was not saved", async () => {
  a.actionReorderQuestions.mockRejectedValue(new Error("down"));
  fireEvent.click(button("Move question 1 down"));
  expect(await screen.findByRole("alert")).toHaveTextContent("That did not go through.");
  expect(order()).toEqual(["q1", "q2", "q3"]);
});

it("turns New question into a quiet Cancel with no plus", () => {
  const add = button("New question");
  expect(add).toHaveAttribute("data-variant", "primary");
  fireEvent.click(add);
  const cancel = button("Cancel");
  expect(cancel).toHaveClass("wb-btn");
  expect(cancel).not.toHaveAttribute("data-variant");
  expect(cancel.querySelector("svg")).toBeNull();
});

it("gives a question's words a row of their own on a phone, as wide as the card", () => {
  const words = screen.getByText("About q1").closest("[data-words]")!;
  expect(words).toHaveClass("order-last", "w-full", "sm:w-auto");
  expect(words.parentElement).toHaveClass("flex-wrap", "sm:flex-nowrap");
  expect(words.parentElement!.parentElement!.querySelector(".grid")).toHaveClass("sm:grid-cols-2");
});

it("marks the chosen level in the look the portal gives a chosen one, with no color of its own", () => {
  const all = button(/^All 3/);
  expect(all).toHaveClass("wb-tab");
  expect(all).toHaveAttribute("aria-current", "page");
  expect(all.style.color).toBe("");
  fireEvent.click(button(/^mastery 0/i));
  expect(all).not.toHaveAttribute("aria-current");
  expect(button(/^mastery 0/i)).toHaveAttribute("aria-current", "page");
});

it("keeps the level he picks, with one save", async () => {
  a.actionUpdateQuestionDifficultyLevel.mockResolvedValue(undefined);
  const level = () => screen.getByRole("combobox", { name: "Level of question 1" });
  fireEvent.change(level(), { target: { value: "6" } });
  await waitFor(() => expect(level()).toHaveValue("6"));
  expect(a.actionUpdateQuestionDifficultyLevel.mock.calls).toEqual([["q1", 6]]);
});
