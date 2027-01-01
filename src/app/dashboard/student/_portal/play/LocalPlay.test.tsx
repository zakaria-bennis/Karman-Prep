// @vitest-environment jsdom
// A lesson's strategy quiz is nowhere but on this device: left half way, it goes on where it was.
import { act, cleanup, render } from "@testing-library/react";
import { afterEach, expect, it, vi } from "vitest";

type ShellProps = {
  questions: { id: string }[];
  index: number;
  attemptKey: string;
  reviews: Record<string, { isCorrect: boolean }>;
  onSubmit(id: string, answer: string): void;
  onNavigate(i: number): void;
};
const shell = vi.hoisted(() => ({ props: null as unknown as ShellProps }));
vi.mock("@/components/learn/quiz-shell/QuizShell", () => ({
  QuizShell: (p: ShellProps) => {
    shell.props = p;
    return null;
  },
}));
import { LocalPlay } from "./LocalPlay";
import { forgetLocal } from "./resume";

const questions = [0, 1, 2].map((right) => ({
  text: `t${right}`,
  choices: ["a", "b", "c", "d"],
  right,
  why: "w",
}));
const open = () =>
  render(
    <LocalPlay
      questions={questions}
      section="Strategy"
      topic="T"
      playKey="abcd1234"
      onFinished={vi.fn()}
      onExit={vi.fn()}
    />
  );
afterEach(cleanup);

it("keeps its answers and its place after it was left, and begins clean once it is finished", () => {
  open();
  const { questions: ids, attemptKey } = shell.props;
  act(() => shell.props.onSubmit(ids[0].id, "A"));
  act(() => shell.props.onNavigate(1));
  cleanup();
  sessionStorage.clear();
  open();
  expect(shell.props.index).toBe(1);
  expect(shell.props.reviews[ids[0].id].isCorrect).toBe(true);
  expect(shell.props.attemptKey).toBe(attemptKey);
  cleanup();
  forgetLocal("abcd1234");
  open();
  expect([shell.props.index, shell.props.reviews]).toEqual([0, {}]);
  expect(shell.props.attemptKey).not.toBe(attemptKey);
});
