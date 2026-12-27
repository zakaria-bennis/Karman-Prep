// @vitest-environment jsdom
// A run's quiz after a reload (founder's recording, 2026-12-08: Safari killed the tab after a pinch).
// A time trial's clock is the server's: a reload never gives back time, a device clock that is off
// never takes any, and a round whose time ran out with nothing answered is never saved as a blank
// round. A skill set keeps its Second chance and an answer's feedback across the reload. The quiz
// screen itself is stood in for, so what the run hands it can be read.
import { act, cleanup, render } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

type ShellProps = {
  startedAtMs?: number;
  index: number;
  rescued?: Record<string, true>;
  rescue?: { left: number; onUse(id: string): Promise<boolean> };
  onFinish(why?: "time"): void;
  onNavigate(i: number): void;
  onSubmit?(id: string, answer: string): Promise<void>;
  onSelectAnswer?(id: string, answer: string | null): void;
};
const shell = vi.hoisted(() => ({ props: null as unknown as ShellProps }));
vi.mock("@/components/learn/quiz-shell/QuizShell", () => ({
  QuizShell: (p: ShellProps) => {
    shell.props = p;
    return null;
  },
}));
const runs = vi.hoisted(() => ({
  submit: vi.fn(),
  answer: vi.fn(),
  resume: vi.fn(),
  chance: vi.fn(),
}));
vi.mock("@/app/learn/quiz-run-actions", () => ({
  actionAnswerRunQuestion: runs.answer,
  actionNoteAnswerSignals: vi.fn(),
  actionResumeRun: runs.resume,
  actionSubmitRunSection: runs.submit,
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
vi.mock("@/app/learn/check-work-actions", () => ({ actionCheckWork: vi.fn() }));
vi.mock("@/app/learn/play-actions", () => ({ actionUseSecondChance: runs.chance }));
vi.mock("./useGenerated", () => ({ takeNew: () => [], useGenerated: () => ({}) }));

const { RunPlay } = await import("./RunPlay");

const runId = "8d7f0c1e-0000-4000-8000-000000000001";
const q = (id: string) => ({ id, subject: "math" }) as never;
const trial = (startedAt: string) =>
  ({
    id: runId,
    kind: "time-trial",
    title: "Time trial",
    scope: "trial:skill:x",
    grading: "end",
    startedAt,
    completedAt: null,
    current: 0,
    reviews: {},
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
        questions: [q("q1"), q("q2")],
      },
    ],
  }) as never;
const review = (questionId: string, isCorrect: boolean) => ({ questionId, isCorrect }) as never;
const set = (over: object = {}) =>
  ({
    ...(trial("2026-12-08T18:00:00.000Z") as object),
    kind: "practice-set",
    scope: "set72:m-linear-functions",
    grading: "instant",
    sections: [
      {
        ...(trial("") as { sections: object[] }).sections[0],
        seconds: null,
        questions: [q("q1"), q("q2")],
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
  vi.clearAllMocks();
});
afterEach(cleanup);

describe("a time trial's clock", () => {
  it("counts down from the server's start, read through the device's offset", () => {
    const now = Date.now();
    // made by the server just now; this device runs two minutes fast (server 120 s behind)
    const start = new Date(now - 120_000).toISOString();
    render(<RunPlay view={trial(start)} seed="s" clockOffset={-120_000} {...handlers()} />);
    // on this device's clock the round began now: not two minutes down
    expect(shell.props.startedAtMs).toBe(now);
  });

  it("a reload inside the limit continues with the time that is left", () => {
    const start = new Date(Date.now() - 400_000).toISOString();
    render(<RunPlay view={trial(start)} seed="s" clockOffset={0} {...handlers()} />);
    // 400 of its 600 seconds are gone: the countdown does not start again
    expect(shell.props.startedAtMs).toBe(Date.parse(start));
  });

  it("time up with nothing answered: no blank round is saved, and the quiz closes", async () => {
    const h = handlers();
    // reopened a day after it was left open: the countdown is already at 0:00
    render(<RunPlay view={trial("2026-12-07T18:00:00.000Z")} seed="s" {...h} />);
    await act(async () => shell.props.onFinish("time"));
    expect(runs.submit).not.toHaveBeenCalled();
    expect(h.onExit).toHaveBeenCalledOnce();
  });

  it("time up with answers picked before the reload: those answers are submitted", async () => {
    sessionStorage.setItem(
      `karman-quiz-ws:${runId}:m1`,
      JSON.stringify({ q1: { answer: "B" }, q2: { answer: null } })
    );
    runs.submit.mockResolvedValue({ ok: true, value: { completedAt: "x" } });
    const h = handlers();
    render(<RunPlay view={trial("2026-12-07T18:00:00.000Z")} seed="s" {...h} />);
    // the clock ran out before the quiz screen could report what it restored
    await act(async () => shell.props.onFinish("time"));
    expect(runs.submit).toHaveBeenCalledOnce();
    expect(runs.submit.mock.calls[0][0].answers).toEqual({ q1: "B" });
    expect(h.onExit).not.toHaveBeenCalled();
  });

  it("Finish pressed by the student is theirs to press, answered or not", async () => {
    runs.submit.mockResolvedValue({ ok: true, value: { completedAt: "x" } });
    render(<RunPlay view={trial(new Date().toISOString())} seed="s" {...handlers()} />);
    await act(async () => shell.props.onFinish());
    expect(runs.submit).toHaveBeenCalledOnce();
  });
});

describe("a time trial on a device whose clock is set during the round", () => {
  const NOW = Date.parse("2026-12-08T18:00:00.000Z");
  const STARTED = new Date(NOW).toISOString();
  /** What the server says once `seconds` of the round are gone. */
  const serverAt = (seconds: number) => ({
    ok: true,
    value: {
      ...(trial(STARTED) as object),
      serverNow: new Date(NOW + seconds * 1000).toISOString(),
    },
  });
  const pass = (seconds: number) =>
    act(async () => void (await vi.advanceTimersByTimeAsync(seconds * 1000)));
  /** Seconds left on the screen. */
  const left = () => 600 - (Date.now() - shell.props.startedAtMs!) / 1000;
  beforeEach(() => {
    vi.useFakeTimers();
    vi.setSystemTime(NOW);
    vi.stubGlobal(
      "fetch",
      vi.fn(async () => new Response("{}"))
    );
  });
  afterEach(() => {
    vi.useRealTimers();
    vi.unstubAllGlobals();
  });

  it("set forward: 0:00 is not the end of the round, and the time that is left comes back", async () => {
    render(<RunPlay view={trial(STARTED)} seed="s" {...handlers()} />);
    await act(async () => shell.props.onSelectAnswer!("q1", "B"));
    await pass(100);
    vi.setSystemTime(Date.now() + 3_600_000);
    runs.resume.mockResolvedValue(serverAt(100));
    await act(async () => shell.props.onFinish("time"));
    expect(runs.submit).not.toHaveBeenCalled();
    expect(left()).toBe(500);
  });

  it("set back: the server's clock is read again, so there is no more time than before", async () => {
    render(<RunPlay view={trial(STARTED)} seed="s" {...handlers()} />);
    await pass(100);
    vi.setSystemTime(Date.now() - 1_800_000);
    runs.resume.mockResolvedValue(serverAt(101));
    await pass(1);
    expect(left()).toBe(499);
  });

  it("the round over by the server's clock is submitted, with times the checks take", async () => {
    render(<RunPlay view={trial(STARTED)} seed="s" {...handlers()} />);
    await act(async () => shell.props.onSelectAnswer!("q1", "B"));
    vi.setSystemTime(Date.now() - 1_800_000);
    runs.resume.mockResolvedValue(serverAt(601));
    runs.submit.mockResolvedValue({ ok: true, value: { completedAt: "x" } });
    await act(async () => shell.props.onFinish("time"));
    expect(runs.submit).toHaveBeenCalledOnce();
    const sent = runs.submit.mock.calls[0][0];
    expect(sent.seconds).toBe(601);
    expect(Object.values(sent.times as Record<string, number>).every((s) => s >= 0)).toBe(true);
  });
});

describe("a time trial's answers (reliability A10)", () => {
  const net = vi.fn(async (_url: string, _init: RequestInit) => new Response("{}"));
  beforeEach(() => vi.stubGlobal("fetch", net));
  afterEach(() => vi.unstubAllGlobals());

  it("each is saved on the server as it is given, and nothing waits for it", async () => {
    render(<RunPlay view={trial(new Date().toISOString())} seed="s" {...handlers()} />);
    await act(async () => shell.props.onSelectAnswer!("q1", "B"));
    expect(net).toHaveBeenCalledOnce();
    const [url, init] = net.mock.calls[0];
    expect(url).toBe("/api/play/answers");
    expect(JSON.parse(init.body as string)).toMatchObject({
      runId,
      answers: [{ questionId: "q1", answer: "B" }],
    });
    expect(runs.submit).not.toHaveBeenCalled();
  });

  it("opened on another device, the answers are there and are submitted", async () => {
    runs.submit.mockResolvedValue({ ok: true, value: { completedAt: "x" } });
    const at = "2026-12-08T18:01:00+00:00";
    const view = {
      ...(trial(new Date().toISOString()) as object),
      picked: { q1: { answer: "C", at } },
    };
    render(<RunPlay view={view as never} seed="s" {...handlers()} />);
    await act(async () => shell.props.onFinish());
    expect(runs.submit.mock.calls[0][0]).toMatchObject({
      answers: { q1: "C" },
      given: { q1: at },
    });
  });
});

describe("a skill set after a reload", () => {
  it("a Second chance already used shows put right, and none is offered again", () => {
    render(<RunPlay view={set({ rescued: "q1" })} seed="s" secondChances={2} {...handlers()} />);
    expect(shell.props.rescued).toEqual({ q1: true });
    expect(shell.props.rescue).toBeUndefined();
  });

  it("a refused Second chance keeps the student in the set (the quiz says it did not go through)", async () => {
    runs.chance.mockResolvedValue({ ok: false, error: "No second chance here" });
    const h = handlers();
    render(<RunPlay view={set()} seed="s" secondChances={1} {...h} />);
    await expect(shell.props.rescue!.onUse("q1")).resolves.toBe(false);
    expect(h.onError).not.toHaveBeenCalled();
  });

  it("an answer's feedback on screen at the reload (Next not pressed) reopens on it", () => {
    sessionStorage.setItem(`karman-quiz-feedback:${runId}`, "q1");
    render(<RunPlay view={set()} seed="s" {...handlers()} />);
    // q1 answered, q2 next: back on q1 with its explanation, not past it
    expect(shell.props.index).toBe(0);
    act(() => shell.props.onNavigate(1));
    expect(shell.props.index).toBe(1);
    expect(sessionStorage.getItem(`karman-quiz-feedback:${runId}`)).toBeNull();
  });

  it("answering keeps that question's feedback for a reload; Next lets it go", async () => {
    const after = set({ reviews: { q1: review("q1", false), q2: review("q2", true) } });
    runs.answer.mockResolvedValue({ ok: true, value: { review: review("q2", true), view: after } });
    render(<RunPlay view={set()} seed="s" {...handlers()} />);
    expect(shell.props.index).toBe(1);
    await act(async () => shell.props.onSubmit!("q2", "A"));
    expect(sessionStorage.getItem(`karman-quiz-feedback:${runId}`)).toBe("q2");
    await act(async () => shell.props.onFinish());
    expect(sessionStorage.getItem(`karman-quiz-feedback:${runId}`)).toBeNull();
  });
});

describe("leaving a set, and the plan's limit", () => {
  it("says how many are answered: those from before, and each one as it is given", async () => {
    const after = set({ reviews: { q1: review("q1", false), q2: review("q2", true) } });
    runs.answer.mockResolvedValue({ ok: true, value: { review: review("q2", true), view: after } });
    const onProgress = vi.fn();
    render(<RunPlay view={set()} seed="s" onProgress={onProgress} {...handlers()} />);
    expect(onProgress).toHaveBeenLastCalledWith(1, 2);
    await act(async () => shell.props.onSubmit!("q2", "A"));
    expect(onProgress).toHaveBeenLastCalledWith(2, 2);
  });

  it("out of free questions in Endless: says so as the limit, and that the run is saved", async () => {
    runs.answer.mockResolvedValue({ ok: false, error: "No more.", limit: true });
    const h = handlers();
    render(<RunPlay view={set({ scope: "endless:section:Math" })} seed="s" {...h} />);
    await act(async () => shell.props.onSubmit!("q2", "A"));
    expect(h.onError).toHaveBeenLastCalledWith("No more. Your run is saved.", true);
    cleanup();
    render(<RunPlay view={set()} seed="s" {...h} />);
    await act(async () => shell.props.onSubmit!("q2", "A"));
    expect(h.onError).toHaveBeenLastCalledWith("No more.", true);
  });
});
