// @vitest-environment jsdom
// The time of the question on screen in a skill set (Daily 10 and Endless share the player): a reload
// goes on from it, and every question starts at nothing. The quiz screen itself is stood in for.
// Invented ids only.
import { act, cleanup, render } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { playNet } from "@/test/play-net";

type ShellProps = {
  index: number;
  onFinish(): void;
  onNavigate(i: number): void;
  onSubmit?(id: string, answer: string): Promise<void>;
};
const shell = vi.hoisted(() => ({ props: null as unknown as ShellProps }));
vi.mock("@/components/learn/quiz-shell/QuizShell", () => ({
  QuizShell: (p: ShellProps) => {
    shell.props = p;
    return null;
  },
}));
const runs = vi.hoisted(() => ({ answer: vi.fn(), resume: vi.fn() }));
vi.mock("@/app/learn/quiz-run-actions", () => ({
  actionNoteAnswerSignals: vi.fn(),
  actionResumeRun: runs.resume,
}));
vi.mock("@/app/learn/saved-question-actions", () => ({
  actionFlagForTutor: vi.fn(),
  actionQuizStudentState: vi.fn(async () => ({ hasTutor: false, saved: {} })),
  actionRemoveTutorFlag: vi.fn(),
  actionReportProblem: vi.fn(),
  actionSetBookmark: vi.fn(),
}));
vi.mock("@/app/learn/remix-actions", () => ({}));
vi.mock("@/app/learn/question-ask-actions", () => ({}));
vi.mock("@/app/learn/play-actions", () => ({ actionUseSecondChance: vi.fn() }));
vi.mock("./useGenerated", () => ({ takeNew: () => [], useGenerated: () => ({}) }));

const { RunPlay } = await import("./RunPlay");

const runId = "8d7f0c1e-0000-4000-8000-000000000001";
const review = (questionId: string, isCorrect: boolean) => ({ questionId, isCorrect }) as never;
const section = (ids: string[]) => ({
  key: "m1",
  title: "Round 1",
  subject: "math",
  seconds: null,
  total: 3,
  breakBefore: false,
  done: false,
  topics: {},
  questions: ids.map((id) => ({ id, subject: "math" })),
});
/** One question answered, the second open. */
const set = (over: object = {}) =>
  ({
    id: runId,
    kind: "practice-set",
    title: "A set",
    scope: "set72:m-linear-functions",
    grading: "instant",
    startedAt: "2026-12-08T18:00:00.000Z",
    completedAt: null,
    current: 0,
    answered: 1,
    total: 3,
    result: null,
    sections: [section(["q1", "q2"])],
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
  vi.clearAllMocks();
  vi.stubGlobal("fetch", playNet({ answer: runs.answer }));
});
afterEach(cleanup);

describe("the time of the question open when a set is reloaded", () => {
  const pass = (seconds: number) => void vi.setSystemTime(Date.now() + seconds * 1000);
  const draw = (over: object = {}) => render(<RunPlay view={set(over)} seed="s" {...handlers()} />);
  const reload = (closedFor = 0, over: object = {}) => {
    window.dispatchEvent(new Event("pagehide"));
    cleanup();
    pass(closedFor);
    draw(over);
  };
  const seconds = async (id = "q2") => {
    runs.answer.mockResolvedValue({ ok: false, error: "refused" });
    await act(async () => shell.props.onSubmit!(id, "A"));
    return runs.answer.mock.calls.at(-1)![0].seconds;
  };
  beforeEach(() => {
    vi.useFakeTimers();
    vi.setSystemTime(Date.parse("2026-12-08T18:00:00.000Z"));
  });
  afterEach(() => void vi.useRealTimers());

  it("goes on through one reload, and through two, without the time the page was closed", async () => {
    draw();
    pass(40);
    reload(25);
    pass(10);
    expect(await seconds()).toBe(50);
    reload();
    pass(5);
    expect(await seconds()).toBe(55);
  });

  it("is that question's alone: the next one, and a new set, start at nothing", async () => {
    draw();
    pass(40);
    // answered on another device meanwhile: another question is open now
    reload(0, { reviews: { q2: review("q2", true) } });
    pass(6);
    expect(await seconds("q1")).toBe(6);
    // left, and another set begun with the same questions in it
    cleanup();
    draw({ id: "8d7f0c1e-0000-4000-8000-000000000002" });
    pass(7);
    expect(await seconds()).toBe(7);
  });

  it("leaves nothing behind once the set is over", async () => {
    draw();
    pass(40);
    window.dispatchEvent(new Event("pagehide"));
    const over = set({
      completedAt: "x",
      reviews: { q1: review("q1", false), q2: review("q2", true) },
    });
    runs.answer.mockResolvedValue({ ok: true, value: { review: review("q2", true), view: over } });
    await act(async () => shell.props.onSubmit!("q2", "A"));
    await act(async () => shell.props.onFinish());
    cleanup();
    expect(Object.keys(sessionStorage).filter((k) => k.includes("spent"))).toEqual([]);
  });

  it("starts at nothing for a question that only comes when Next asks for one", async () => {
    // both answered, and the one after them did not come along
    draw({ reviews: { q1: review("q1", false), q2: review("q2", true) } });
    pass(40);
    runs.resume.mockResolvedValue({
      ok: true,
      value: set({
        sections: [section(["q1", "q2", "q3"])],
        reviews: { q1: review("q1", false), q2: review("q2", true) },
      }),
    });
    await act(async () => shell.props.onNavigate(2));
    expect(shell.props.index).toBe(2);
    pass(8);
    expect(await seconds("q3")).toBe(8);
  });

  it("goes on when a later question is asked for while one is open", async () => {
    draw({ sections: [section(["q1", "q2", "q3"])] });
    pass(20);
    runs.resume.mockResolvedValue({
      ok: true,
      value: set({ sections: [section(["q1", "q2", "q3"])] }),
    });
    await act(async () => shell.props.onNavigate(2));
    expect(shell.props.index).toBe(1);
    pass(5);
    expect(await seconds()).toBe(25);
  });

  it("does not run while the last answer's feedback is up again after a reload", async () => {
    sessionStorage.setItem(`karman-quiz-feedback:${runId}`, "q1");
    draw();
    expect(shell.props.index).toBe(0);
    pass(30);
    reload();
    pass(30);
    act(() => shell.props.onNavigate(1));
    expect(shell.props.index).toBe(1);
    pass(9);
    // a look back at an answered question is still time the open one has had
    act(() => shell.props.onNavigate(0));
    pass(2);
    act(() => shell.props.onNavigate(1));
    expect(await seconds()).toBe(11);
  });
});
