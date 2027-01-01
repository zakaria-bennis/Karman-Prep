// @vitest-environment jsdom
// One answer on its way to Karman, in a set graded as it goes: it does not get through, another page or device
// had answered first, or the student leaves meanwhile. The quiz screen is stood in for. Invented ids only.
import type { ReactElement } from "react";
import { act, cleanup, render } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { ANSWERED_ELSEWHERE, NOT_SENT } from "@/components/learn/quiz-shell/QuizAlert";
import { SEND_AGAIN_MS } from "@/lib/quiz/hand-in";
import { loadWorkspaces } from "@/lib/quiz/workspace";
import { playNet } from "@/test/play-net";

type ShellProps = {
  reviews: object;
  startedAtMs?: number;
  clockHeldAt?: number;
  index: number;
  exiting?: boolean;
  sentId?: string | null;
  onExit(): void;
  onSubmit?(id: string, answer: string): Promise<void>;
  onSelectAnswer?(id: string, answer: string | null): void;
  feedback?: ReactElement<{ text: string | null }>;
};
const shell = vi.hoisted(() => ({ props: null as unknown as ShellProps }));
vi.mock("@/components/learn/quiz-shell/QuizShell", () => ({
  QuizShell: (p: ShellProps) => {
    shell.props = p;
    return null;
  },
}));
vi.mock("@/app/learn/quiz-run-actions", () => ({ actionNoteAnswerSignals: vi.fn() }));
vi.mock("@/app/learn/saved-question-actions", () => ({
  actionQuizStudentState: vi.fn(async () => ({ hasTutor: false, saved: {} })),
}));
vi.mock("@/app/learn/remix-actions", () => ({}));
vi.mock("@/app/learn/question-ask-actions", () => ({}));
vi.mock("@/app/learn/play-actions", () => ({}));
vi.mock("./useGenerated", () => ({ takeNew: () => [], useGenerated: () => ({}) }));
import { RunPlay } from "./RunPlay";

const runs = { answer: vi.fn() };
const runId = "8d7f0c1e-0000-4000-8000-000000000001";
const review = (questionId: string, isCorrect: boolean) => ({ questionId, isCorrect }) as never;
const set = (over: object = {}) =>
  ({
    id: runId,
    kind: "practice-set",
    title: "Skill set",
    scope: "set72:m-linear-functions",
    grading: "instant",
    startedAt: "2026-12-08T18:00:00.000Z",
    completedAt: null,
    current: 0,
    answered: 1,
    total: 2,
    result: null,
    sections: [
      {
        key: "m1",
        title: "Round 1",
        subject: "math",
        seconds: null,
        total: 2,
        breakBefore: false,
        done: false,
        topics: {},
        questions: ["q1", "q2"].map((id) => ({ id, subject: "math" })),
      },
    ],
    reviews: { q1: review("q1", false) },
    ...over,
  }) as never;
const handlers = () => ({
  onFinished: vi.fn(),
  onFinishing: vi.fn(),
  onExit: vi.fn(),
  onError: vi.fn(),
});

beforeEach(() => {
  sessionStorage.clear();
  localStorage.clear();
  runs.answer.mockReset();
  vi.stubGlobal("fetch", playNet({ answer: runs.answer }));
});
afterEach(() => {
  cleanup();
  vi.unstubAllGlobals();
});

describe("an answer that does not get through", () => {
  const said = () => shell.props.feedback!.props.text;
  const NOW = Date.parse("2026-12-08T18:00:00Z");
  const after = set({ reviews: { q1: review("q1", false), q2: review("q2", true) } });
  const through = { ok: true, value: { review: review("q2", true), view: after } };
  beforeEach(() => {
    vi.useFakeTimers();
    vi.setSystemTime(NOW);
  });
  afterEach(() => vi.useRealTimers());
  const later = (seconds: number) => vi.setSystemTime(Date.now() + seconds * 1000);
  const send = () => act(async () => shell.props.onSubmit!("q2", "A"));

  it("leaves the question in sight with the message, and Submit sends it again", async () => {
    const h = handlers();
    render(<RunPlay view={set()} seed="s" {...h} />);
    sessionStorage.setItem(`karman-quiz-start:${runId}`, String(NOW));
    later(20);
    runs.answer.mockRejectedValue(new TypeError("Failed to fetch"));
    await send();
    expect(h.onError).not.toHaveBeenCalled();
    expect(shell.props.index).toBe(1);
    expect(said()).toBe(NOT_SENT);
    // the clock stands at the first press, however often it is tried
    later(60);
    await send();
    expect(shell.props.clockHeldAt).toBe(NOW + 20_000);
    later(40);
    runs.answer.mockResolvedValue(through);
    await send();
    expect(said()).toBeNull();
    expect(shell.props.clockHeldAt).toBeUndefined();
    expect(shell.props.startedAtMs).toBe(NOW + 100_000);
    // twenty seconds of work, not two minutes
    expect(runs.answer.mock.calls.map(([sent]) => sent.seconds)).toEqual([20, 20, 20]);
  });

  it("stays the answer, whatever is picked meanwhile, and is sent again by itself", async () => {
    render(<RunPlay view={set()} seed="s" {...handlers()} />);
    runs.answer.mockRejectedValue(new TypeError("Failed to fetch"));
    await send();
    expect(shell.props.sentId).toBe("q2");
    // Karman may have graded the first: no other goes in its place
    await act(async () => shell.props.onSubmit!("q2", "B"));
    runs.answer.mockResolvedValue(through);
    await act(() => vi.advanceTimersByTimeAsync(SEND_AGAIN_MS));
    expect(runs.answer.mock.calls.map(([sent]) => sent.answer)).toEqual(["A", "A", "A"]);
    expect(said()).toBeNull();
    expect(shell.props.sentId).toBeNull();
    expect(shell.props.reviews).toMatchObject({ q2: { isCorrect: true } });
  });

  it("goes the moment the connection is back", async () => {
    render(<RunPlay view={set()} seed="s" {...handlers()} />);
    runs.answer.mockRejectedValueOnce(new TypeError("Failed to fetch")).mockResolvedValue(through);
    await send();
    await act(async () => void window.dispatchEvent(new Event("online")));
    expect(said()).toBeNull();
    expect(runs.answer).toHaveBeenCalledTimes(2);
  });

  it("is in place again after the battery died, until it is graded", async () => {
    render(<RunPlay view={set()} seed="s" {...handlers()} />);
    act(() => shell.props.onSelectAnswer!("q2", "C"));
    cleanup();
    sessionStorage.clear();
    render(<RunPlay view={set()} seed="s" {...handlers()} />);
    expect(loadWorkspaces(runId).q2.answer).toBe("C");
  });

  it("says a server's hiccup there too, but hands a refusal on", async () => {
    const h = handlers();
    render(<RunPlay view={set()} seed="s" {...h} />);
    runs.answer.mockResolvedValue({ ok: false, error: "Not saved.", passing: true });
    await send();
    expect(said()).toBe("Not saved.");
    expect(h.onError).not.toHaveBeenCalled();
    runs.answer.mockResolvedValue({ ok: false, error: "No more.", limit: true });
    await send();
    expect(h.onError).not.toHaveBeenCalled(); // said beside the question first
    await send();
    expect(h.onError).toHaveBeenCalledExactlyOnceWith("No more. Your set is saved.", true);
  });
});

describe("an answer and another page, or Exit", () => {
  const graded = (studentAnswer: string) => ({
    ok: true,
    value: { review: { ...(review("q2", true) as object), studentAnswer }, done: false },
  });
  const open = (h = handlers()) => {
    render(<RunPlay view={set({ current: 1 })} seed="s" {...h} />);
    return h;
  };

  it("says so when another page or device had answered it first, and only then", async () => {
    open();
    runs.answer.mockResolvedValue(graded("27"));
    await act(async () => shell.props.onSubmit!("q2", "31"));
    expect(shell.props.feedback!.props.text).toBe(ANSWERED_ELSEWHERE);
    cleanup();
    open();
    await act(async () => shell.props.onSubmit!("q2", "27"));
    expect(shell.props.feedback!.props.text).toBeNull();
  });

  it("Exit waits for an answer on its way, so the count behind it has it", async () => {
    const h = open();
    let arrive = (_: unknown) => {};
    runs.answer.mockReturnValue(new Promise((done) => (arrive = done)));
    await act(async () => void shell.props.onSubmit!("q2", "A"));
    await act(async () => shell.props.onExit());
    expect(shell.props.exiting).toBe(true);
    expect(h.onExit).not.toHaveBeenCalled();
    await act(async () => arrive(graded("A")));
    expect(h.onExit).toHaveBeenCalledOnce();
  });
});
