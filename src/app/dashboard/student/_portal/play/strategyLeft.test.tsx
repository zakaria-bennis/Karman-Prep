// @vitest-environment jsdom
// A strategy quiz left halfway opens where it was left, and a finished one starts anew.
import { act, cleanup, render } from "@testing-library/react";
import { afterEach, beforeEach, expect, it, vi } from "vitest";

type Shell = {
  questions: { id: string }[];
  index: number;
  reviews: Record<string, { studentAnswer: string }>;
  onSubmit(id: string, answer: string): void;
  onNavigate(i: number): void;
  onFinish(): void;
};
let shell: Shell;
vi.mock("@/components/learn/quiz-shell/QuizShell", () => ({
  QuizShell: (p: Shell) => ((shell = p), null),
}));
import { browserOf } from "../browserKeys";
import { LocalPlay } from "./LocalPlay";

const made = ["one", "two", "three"].map((text) => ({
  text,
  choices: ["a", "b", "c", "d"],
  right: 1,
  why: "",
}));
let n = 0;
const open = (questions = made, onFinished = vi.fn()) => {
  cleanup();
  render(
    <LocalPlay
      questions={questions}
      section="Strategy"
      topic="Circles"
      playKey={`0000000${n++}`}
      leftAs="m-circles"
      onFinished={onFinished}
      onExit={() => {}}
    />
  );
  return onFinished;
};
const said = () => shell.questions.map((q) => shell.reviews[q.id]?.studentAnswer ?? null);

beforeEach(() => {
  localStorage.clear();
  sessionStorage.clear();
  browserOf("student_a");
});
afterEach(() => browserOf(null));

it("comes back with its answers, on the question it was left on", () => {
  open();
  act(() => shell.onSubmit(shell.questions[0].id, "B"));
  act(() => shell.onNavigate(1));
  open();
  expect(said()).toEqual(["B", null, null]);
  expect(shell.index).toBe(1);
  // another student on the same computer
  browserOf("student_b");
  open();
  expect(said()).toEqual([null, null, null]);
});

it("starts anew once it was finished, or once its questions changed", () => {
  const done = open();
  act(() => shell.onSubmit(shell.questions[0].id, "B"));
  open([...made.slice(0, 2), { ...made[2], text: "another" }]);
  expect(said()).toEqual([null, null, null]);
  open();
  expect(said()).toEqual(["B", null, null]);
  act(() => shell.onFinish());
  expect(done).not.toHaveBeenCalled();
  open();
  expect(said()).toEqual([null, null, null]);
});
