// @vitest-environment jsdom
// A challenge answer with no connection: the question stays, and the wait is not counted. Invented ids only.
import type { ReactElement } from "react";
import { act, cleanup, render } from "@testing-library/react";
import { afterEach, beforeEach, expect, it, vi } from "vitest";

type ShellProps = {
  clockHeldAt?: number;
  index: number;
  total: number;
  reviews: object;
  feedback: ReactElement<{ text: string | null }>;
  onSubmit(id: string, answer: string): Promise<unknown>;
  onFinish(): void;
};
const shell = vi.hoisted(() => ({ props: null as unknown as ShellProps }));
vi.mock("@/components/learn/quiz-shell/QuizShell", () => ({
  QuizShell: (p: ShellProps) => {
    shell.props = p;
    return null;
  },
}));
const answer = vi.hoisted(() => vi.fn());

import { playNet } from "@/test/play-net";
import { ANSWERED_ELSEWHERE, NOT_SENT } from "@/components/learn/quiz-shell/QuizAlert";
import { ChallengePlay } from "./ChallengePlay";
import { PlayViewer } from "./playViewer";

const NOW = Date.parse("2026-12-08T18:00:00Z");
const today = {
  day: "2026-12-08",
  seed: "s",
  open: ["math"],
  answered: {},
  questions: [{ subject: "math", question: { id: "q1", subject: "math" } }],
} as never;

beforeEach(() => {
  sessionStorage.clear();
  localStorage.clear();
  vi.stubGlobal("fetch", playNet({ challenge: answer }));
  vi.useFakeTimers();
  vi.setSystemTime(NOW);
});
afterEach(() => {
  cleanup();
  vi.useRealTimers();
});

it("an answer that does not get through stays in sight, and is sent again with the time it took", async () => {
  const onError = vi.fn();
  render(<ChallengePlay today={today} onFinished={vi.fn()} onExit={vi.fn()} onError={onError} />);
  const send = () => act(async () => void (await shell.props.onSubmit("q1", "A")));
  vi.setSystemTime(NOW + 15_000);
  answer.mockRejectedValue(new TypeError("Failed to fetch"));
  await send();
  expect(onError).not.toHaveBeenCalled();
  expect(shell.props.feedback.props.text).toBe(NOT_SENT);
  expect(shell.props.clockHeldAt).toBe(NOW + 15_000);
  vi.setSystemTime(NOW + 90_000);
  answer.mockResolvedValue({ ok: true, value: { review: { isCorrect: true }, done: null } });
  await send();
  expect(answer.mock.calls.map(([sent]) => sent.activeMs)).toEqual([15_000, 15_000]);
  expect(shell.props.feedback.props.text).toBeNull();
  expect(shell.props.reviews).toEqual({ q1: { isCorrect: true } });
});

it("counts both of the day's questions when one was answered before it was opened again", async () => {
  const onFinished = vi.fn();
  const reopened = {
    day: "2026-12-08",
    seed: "s",
    open: ["math"],
    answered: { reading: { isCorrect: true } },
    questions: [
      { subject: "reading", question: { id: "q0", subject: "reading" } },
      { subject: "math", question: { id: "q1", subject: "math" } },
    ],
  } as never;
  render(
    <ChallengePlay today={reopened} onFinished={onFinished} onExit={vi.fn()} onError={vi.fn()} />
  );
  // it is the day's second question, whichever is answered first
  expect([shell.props.index, shell.props.total]).toEqual([1, 2]);
  // and Back shows the first one as it was graded
  expect(shell.props.reviews).toEqual({ q0: { isCorrect: true } });
  answer.mockResolvedValue({ ok: true, value: { review: { isCorrect: false }, done: null } });
  await act(async () => void (await shell.props.onSubmit("q1", "A")));
  act(() => shell.props.onFinish());
  expect(onFinished.mock.calls[0][0].answers).toEqual([
    { ok: true, skill: "Reading and Writing" },
    { ok: false, skill: "Math" },
  ]);
});

it("says so when the question had its answer from another device", async () => {
  render(<ChallengePlay today={today} onFinished={vi.fn()} onExit={vi.fn()} onError={vi.fn()} />);
  const review = { isCorrect: false, studentAnswer: "B" };
  answer.mockResolvedValue({ ok: true, value: { review, done: null } });
  await act(async () => void (await shell.props.onSubmit("q1", "A")));
  expect(shell.props.feedback.props.text).toBe(ANSWERED_ELSEWHERE);
});

it("keeps each student's work apart on a shared computer", () => {
  const play = (who: string) =>
    render(
      <PlayViewer who={who}>
        <ChallengePlay today={today} onFinished={vi.fn()} onExit={vi.fn()} onError={vi.fn()} />
      </PlayViewer>
    );
  play("a");
  const first = (shell.props as unknown as { attemptKey: string }).attemptKey;
  cleanup();
  play("b");
  expect((shell.props as unknown as { attemptKey: string }).attemptKey).not.toBe(first);
});
