// @vitest-environment jsdom
// A time trial open on two devices (blind test, 2027-01-01: handed in on one, the other ran on and took answers that
// did not count, without a word). The quiz screen is stood in for. Invented ids only.
import { readFileSync } from "node:fs";
import { act, cleanup, fireEvent, render, screen } from "@testing-library/react";
import { afterEach, beforeEach, expect, it, vi } from "vitest";

type ShellProps = {
  answers?: Record<string, string | null>;
  onCheck(): void;
  onFinish(why: "time"): void;
  onSelectAnswer(id: string, answer: string | null): void;
};
const shell = vi.hoisted(() => ({ props: null as unknown as ShellProps }));
vi.mock("@/components/learn/quiz-shell/QuizShell", () => ({
  QuizShell: (p: ShellProps) => {
    shell.props = p;
    return null;
  },
}));
const resume = vi.hoisted(() => vi.fn());
vi.mock("@/app/learn/quiz-run-actions", () => ({
  actionNoteAnswerSignals: vi.fn(),
  actionResumeRun: resume,
}));
vi.mock("@/app/learn/saved-question-actions", () => ({
  actionQuizStudentState: vi.fn(async () => ({ hasTutor: false, saved: {} })),
}));
vi.mock("@/app/learn/remix-actions", () => ({}));
vi.mock("@/app/learn/question-ask-actions", () => ({}));
vi.mock("@/app/learn/play-actions", () => ({}));
vi.mock("./useGenerated", () => ({ takeNew: () => [], useGenerated: () => ({}) }));
import { RunPlay } from "./RunPlay";

const trial = (over: object = {}) =>
  ({
    id: "8d7f0c1e-0000-4000-8000-000000000002",
    kind: "time-trial",
    title: "Time trial",
    scope: "trial",
    grading: "end",
    startedAt: new Date().toISOString(),
    completedAt: null,
    current: 0,
    answered: 0,
    total: 2,
    result: null,
    sections: [
      {
        key: "m1",
        title: "Round 1",
        subject: "math",
        seconds: 600,
        total: 2,
        breakBefore: false,
        done: false,
        topics: {},
        questions: ["q1", "q2"].map((id) => ({ id, subject: "math" })),
      },
    ],
    reviews: {},
    ...over,
  }) as never;
const handlers = () => ({
  onFinished: vi.fn(),
  onFinishing: vi.fn(),
  onExit: vi.fn(),
  onError: vi.fn(),
});
const save = vi.fn();

beforeEach(() => {
  sessionStorage.clear();
  localStorage.clear();
  save.mockReset();
  resume.mockReset();
  vi.stubGlobal("fetch", save);
});
afterEach(() => {
  cleanup();
  vi.unstubAllGlobals();
});
const answers = (status: number) =>
  save.mockImplementation(async () => new Response("{}", { status }));
const pick = (id: string) => act(async () => shell.props.onSelectAnswer(id, "A"));

it("handed in over there: says so, and how many answers here do not count, then shows the result", async () => {
  const h = handlers();
  render(<RunPlay view={trial()} seed="s" {...h} />);
  answers(200);
  await pick("q1");
  answers(409);
  const done = trial({ completedAt: new Date().toISOString() });
  resume.mockResolvedValue({ ok: true, value: done });
  await pick("q2");
  expect(screen.getByRole("alert").textContent).toContain(
    "You submitted this round on another page or device. 1 answer on this device had not been saved by then and does not count."
  );
  expect(h.onFinished).not.toHaveBeenCalled();
  fireEvent.click(screen.getByText("Continue"));
  expect(h.onFinished).toHaveBeenCalledExactlyOnceWith(done);
});

it("started anew over there: this one closes", async () => {
  const h = handlers();
  render(<RunPlay view={trial()} seed="s" {...h} />);
  answers(409);
  resume.mockResolvedValue({ ok: true, value: trial() });
  vi.useFakeTimers();
  await pick("q1");
  await act(() => vi.advanceTimersByTimeAsync(3000));
  vi.useRealTimers();
  fireEvent.click(screen.getByText("Close"));
  expect(h.onExit).toHaveBeenCalledOnce();
});

it("Check your work opens with what was answered over there", async () => {
  render(<RunPlay view={trial()} seed="s" {...handlers()} />);
  answers(200);
  await pick("q1");
  const at = new Date(Date.now() + 1_000).toISOString();
  resume.mockResolvedValue({ ok: true, value: trial({ picked: { q2: { answer: "C", at } } }) });
  await act(async () => shell.props.onCheck());
  expect(shell.props.answers).toEqual({ q1: "A", q2: "C" });
  expect(screen.queryByRole("alert")).toBeNull();
});

it("is drawn over the quiz, and over all that is open in it", () => {
  // it was there and worked, under a quiz that covered it whole (blind test, 2027-01-01)
  const layers = (file: string) =>
    [...readFileSync(file, "utf8").matchAll(/z-index: (\d+)/g)].map((m) => +m[1]);
  const shell = ["quiz-shell", "nav", "leave", "more"].flatMap((f) =>
    layers(`src/components/learn/quiz-shell/${f}.module.css`)
  );
  const css = readFileSync("src/app/dashboard/student/_portal/play/play.module.css", "utf8");
  const over = +/\.over \{[^}]*z-index: (\d+)/.exec(css)![1];
  expect(over).toBeGreaterThan(Math.max(...shell));
});

// The time ran out with no connection, and the other device had closed the round: three answers were gone, unsaid
it("time over without a connection: says how many answers here do not count, then shows the result", async () => {
  const h = handlers();
  render(<RunPlay view={trial()} seed="s" {...h} />);
  save.mockRejectedValue(new TypeError("Failed to fetch"));
  await pick("q1");
  const blank = { studentAnswer: null };
  const done = trial({
    completedAt: new Date().toISOString(),
    reviews: { q1: blank, q2: blank },
  });
  save.mockImplementation(async () => Response.json({ ok: true, value: done }));
  await act(async () => shell.props.onFinish("time"));
  expect(screen.getByRole("alert").textContent).toContain(
    "Time ran out. 1 answer on this device had not been saved by then and does not count."
  );
  expect(h.onFinished).not.toHaveBeenCalled();
  fireEvent.click(screen.getByText("Continue"));
  expect(h.onFinished).toHaveBeenCalledExactlyOnceWith(done);
});

// Karman refuses an answer once the round is being graded, a moment before it is closed
it("refused while the other device's round is being graded: never says it was started again", async () => {
  render(<RunPlay view={trial()} seed="s" {...handlers()} />);
  answers(409);
  resume.mockResolvedValueOnce({ ok: true, value: trial() });
  resume.mockResolvedValue({ ok: true, value: trial({ completedAt: new Date().toISOString() }) });
  vi.useFakeTimers();
  await pick("q1");
  expect(screen.queryByRole("alert")).toBeNull();
  await act(() => vi.advanceTimersByTimeAsync(1500));
  vi.useRealTimers();
  expect(screen.getByRole("alert").textContent).toContain("You submitted this round on another");
});
