// @vitest-environment jsdom
// A run's quiz after a reload (founder's recording, 2026-12-08: Safari killed the tab after a pinch).
// A time trial's clock is the server's: a reload never gives back time, a device clock that is off
// never takes any, and a round whose time ran out with nothing answered is never saved as a blank
// round. A skill set keeps its Second chance and an answer's feedback across the reload. The quiz
// screen itself is stood in for, so what the run hands it can be read.
import type { ReactElement } from "react";
import { act, cleanup, render } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { playNet } from "@/test/play-net";
import { loadWorkspaces } from "@/lib/quiz/workspace";

type ShellProps = {
  mode: { grading: string; clock: { kind: string } };
  section: string;
  unit?: string;
  hasCalculator?: boolean;
  reviews: object;
  startedAtMs?: number;
  clockHeldAt?: number;
  index: number;
  rescued?: Record<string, true>;
  rescue?: { left: number; onUse(id: string): Promise<boolean> };
  onFinish(why?: "time"): void;
  onExit(): void;
  exiting?: boolean;
  sentId?: string | null;
  onNavigate(i: number): void;
  onSubmit?(id: string, answer: string): Promise<void>;
  onSelectAnswer?(id: string, answer: string | null): void;
  submitting?: boolean;
  feedback?: ReactElement<{ text: string | null }>;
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
vi.mock("@/app/learn/play-actions", () => ({ actionUseSecondChance: runs.chance }));
vi.mock("./useGenerated", () => ({ takeNew: () => [], useGenerated: () => ({}) }));

const { RunPlay } = await import("./RunPlay");
const { ANSWERED_ELSEWHERE, NOT_SENT } = await import("@/components/learn/quiz-shell/QuizAlert");
const { SEND_AGAIN_MS, SUBMIT_GIVES_UP_MS } = await import("@/lib/quiz/hand-in");

const net = playNet({ answer: runs.answer, section: runs.submit });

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
  localStorage.clear();
  vi.clearAllMocks();
  runs.submit.mockReset();
  vi.stubGlobal("fetch", net);
});
afterEach(() => {
  cleanup();
  vi.unstubAllGlobals();
});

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
  });
  afterEach(() => void vi.useRealTimers());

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

describe("a time trial's bars", () => {
  const NOW = Date.parse("2026-12-08T18:00:00.000Z");
  const pass = (seconds: number) =>
    act(async () => void (await vi.advanceTimersByTimeAsync(seconds * 1000)));
  const hide = (hidden: boolean) =>
    act(async () => {
      Object.defineProperty(document, "hidden", { configurable: true, value: hidden });
      document.dispatchEvent(new Event("visibilitychange"));
    });
  beforeEach(() => {
    vi.useFakeTimers();
    vi.setSystemTime(NOW);
  });
  afterEach(() => {
    vi.useRealTimers();
    Reflect.deleteProperty(document, "hidden");
  });

  it("are the time each question was open: on paper, come back to, hidden, reloaded", async () => {
    runs.submit.mockResolvedValue({ ok: true, value: { completedAt: "x" } });
    const onOpenTimes = vi.fn();
    const draw = () =>
      render(
        <RunPlay
          view={trial(new Date(NOW).toISOString())}
          seed="s"
          onOpenTimes={onOpenTimes}
          {...handlers()}
        />
      );
    draw();
    // a minute and a half on paper, with nothing pressed
    await pass(90);
    await act(async () => shell.props.onNavigate(1));
    await pass(20);
    await hide(true);
    await pass(40);
    await hide(false);
    await act(async () => shell.props.onNavigate(0));
    await pass(15);
    // the page is closed for ten seconds and opened again
    cleanup();
    await pass(10);
    draw();
    await pass(5);
    await act(async () => shell.props.onFinish());
    expect(onOpenTimes).toHaveBeenCalledOnce();
    expect(onOpenTimes.mock.calls[0][0]).toEqual({ q1: 120_000, q2: 60_000 });
    // together they are the time the round used, which "a question" and the total go by
    expect(runs.submit.mock.calls[0][0].seconds).toBe(180);
  });
});

describe("the time saved with a time trial's answers, after a reload", () => {
  const NOW = Date.parse("2026-12-08T18:00:00.000Z");
  const pass = (seconds: number) =>
    act(async () => void (await vi.advanceTimersByTimeAsync(seconds * 1000)));
  const draw = () =>
    render(<RunPlay view={trial(new Date(NOW).toISOString())} seed="s" {...handlers()} />);
  /** The page goes, is closed for `seconds`, and opens again. */
  const reload = async (seconds = 0, told = true) => {
    if (told) window.dispatchEvent(new Event("pagehide"));
    cleanup();
    await pass(seconds);
    draw();
  };
  const go = (i: number) => act(async () => shell.props.onNavigate(i));
  const sent = () => runs.submit.mock.calls[0][0].times;
  beforeEach(() => {
    vi.useFakeTimers();
    vi.setSystemTime(NOW);
    runs.submit.mockResolvedValue({ ok: true, value: { completedAt: "x" } });
  });
  afterEach(() => void vi.useRealTimers());

  it("a question already left keeps its time, and the closed page is on none", async () => {
    draw();
    await pass(70);
    await go(1);
    await pass(20);
    await reload(30);
    await pass(5);
    await act(async () => shell.props.onFinish());
    expect(sent()).toEqual({ q1: 70, q2: 25 });
    // handed in: nothing of the round is kept
    expect(Object.keys(sessionStorage).filter((k) => /spent|open/.test(k))).toEqual([]);
  });

  it("holds through two reloads, one of them with no word from the page", async () => {
    draw();
    await pass(40);
    await go(1);
    await pass(10);
    await reload();
    await pass(10);
    await go(0);
    // the browser killed the tab: only what was open since the last press is gone
    await pass(8);
    await reload(0, false);
    await pass(6);
    await act(async () => shell.props.onFinish());
    expect(sent()).toEqual({ q1: 46, q2: 20 });
  });

  it("is handed in when the clock runs out after a reload", async () => {
    // the quiz screen, stood in for here, keeps the answer picked
    const picked = { q1: { answer: "B" }, q2: { answer: null } };
    sessionStorage.setItem(`karman-quiz-ws:${runId}:m1`, JSON.stringify(picked));
    draw();
    await pass(200);
    await go(1);
    await pass(100);
    await reload();
    await pass(300);
    await act(async () => shell.props.onFinish("time"));
    expect(sent()).toEqual({ q1: 200, q2: 400 });
    expect(runs.submit.mock.calls[0][0].seconds).toBe(600);
  });
});

describe("a time trial's answers (reliability A10)", () => {
  it("each is saved on the server as it is given, and nothing waits for it", async () => {
    render(<RunPlay view={trial(new Date().toISOString())} seed="s" {...handlers()} />);
    await act(async () => shell.props.onSelectAnswer!("q1", "B"));
    expect(net).toHaveBeenCalledOnce();
    const [url, init] = net.mock.calls[0];
    expect(url).toBe("/api/play/answers");
    expect(JSON.parse(init!.body as string)).toMatchObject({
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

describe("a time trial's round that does not get through", () => {
  const silent = () => new Promise<never>(() => {});
  const pass = (ms: number) => act(async () => void (await vi.advanceTimersByTimeAsync(ms)));
  const said = () => shell.props.feedback?.props.text ?? null;
  const open = async (h = handlers(), secondsAgo = 0) => {
    const startedAt = new Date(Date.now() - secondsAgo * 1000).toISOString();
    render(<RunPlay view={trial(startedAt)} seed="s" {...h} />);
    await act(async () => shell.props.onSelectAnswer!("q1", "B"));
    return h;
  };
  beforeEach(() => void vi.useFakeTimers());
  afterEach(() => void vi.useRealTimers());

  it("gives up after its limit, says so in the round, and Submit sends the same answers again", async () => {
    runs.submit.mockImplementation(silent);
    const h = await open();
    await act(async () => shell.props.onFinish());
    expect(shell.props.submitting).toBe(true);
    await pass(SUBMIT_GIVES_UP_MS - 1);
    expect(said()).toBeNull();
    await pass(1);
    expect(said()).toBe(NOT_SENT);
    expect(shell.props.submitting).toBe(false);
    // the one that never answered is ended
    expect((runs.submit.mock.calls[0][1] as AbortSignal).aborted).toBe(true);
    expect(h.onError).not.toHaveBeenCalled();
    runs.submit.mockImplementation(async () => ({ ok: true, value: { completedAt: "x" } }));
    await act(async () => shell.props.onFinish());
    expect(runs.submit).toHaveBeenCalledTimes(2);
    expect(runs.submit.mock.calls[1][0].answers).toEqual({ q1: "B" });
    expect(said()).toBeNull();
    expect(h.onFinished).toHaveBeenCalledOnce();
  });

  it("the line goes once the student moves on, with every answer still there", async () => {
    runs.submit.mockRejectedValue(new TypeError("Failed to fetch"));
    await open();
    await act(async () => shell.props.onFinish());
    expect(said()).toBe(NOT_SENT);
    // with time left it is theirs to send again
    await pass(SEND_AGAIN_MS * 3);
    expect(runs.submit).toHaveBeenCalledOnce();
    await act(async () => shell.props.onNavigate(1));
    expect(said()).toBeNull();
  });

  it("time up: it is sent again by itself until it arrives", async () => {
    runs.submit.mockRejectedValue(new TypeError("Failed to fetch"));
    const h = await open(handlers(), 600);
    await act(async () => shell.props.onFinish("time"));
    expect(said()).toBe(NOT_SENT);
    await pass(SEND_AGAIN_MS);
    expect(runs.submit).toHaveBeenCalledTimes(2);
    runs.submit.mockResolvedValue({ ok: true, value: { completedAt: "x" } });
    await pass(SEND_AGAIN_MS);
    expect(runs.submit).toHaveBeenCalledTimes(3);
    expect(runs.submit.mock.calls[2][0].answers).toEqual({ q1: "B" });
    expect(h.onFinished).toHaveBeenCalledOnce();
  });

  it("the clock running out while one is on its way: that one is sent again too", async () => {
    runs.submit.mockImplementation(silent);
    await open();
    await act(async () => shell.props.onFinish());
    await act(async () => shell.props.onFinish("time"));
    await pass(SUBMIT_GIVES_UP_MS + SEND_AGAIN_MS);
    expect(runs.submit).toHaveBeenCalledTimes(2);
  });

  it("sent again with the answers as they stood when the clock ran out", async () => {
    runs.submit.mockImplementation(silent);
    const h = await open();
    await act(async () => shell.props.onFinish());
    await act(async () => shell.props.onSelectAnswer!("q1", "C"));
    await act(async () => shell.props.onFinish("time"));
    await act(async () => shell.props.onSelectAnswer!("q1", "D"));
    runs.submit.mockResolvedValue({ ok: true, value: { completedAt: "x" } });
    await pass(SUBMIT_GIVES_UP_MS + SEND_AGAIN_MS);
    expect(runs.submit.mock.calls.map(([sent]) => sent.answers)).toEqual([
      { q1: "B" },
      { q1: "C" },
    ]);
    expect(h.onFinished).toHaveBeenCalledOnce();
  });

  it("time up: something that failed is asked again, and a refusal is handed on", async () => {
    runs.submit.mockResolvedValue({ ok: false, error: "Not finished.", passing: true });
    const h = await open(handlers(), 600);
    await act(async () => shell.props.onFinish("time"));
    await pass(SEND_AGAIN_MS);
    expect(runs.submit).toHaveBeenCalledTimes(2);
    expect(h.onError).not.toHaveBeenCalled();
    runs.submit.mockResolvedValue({ ok: false, error: "No more.", limit: true });
    await pass(SEND_AGAIN_MS * 3);
    expect(runs.submit).toHaveBeenCalledTimes(3);
    expect(h.onError).toHaveBeenCalledExactlyOnceWith("No more.", true);
  });

  it("with time left, something that failed is said at once", async () => {
    runs.submit.mockResolvedValue({ ok: false, error: "Not finished.", passing: true });
    const h = await open();
    await act(async () => shell.props.onFinish());
    expect(h.onError).toHaveBeenCalledExactlyOnceWith("Not finished.", undefined);
  });

  it("left, it is not sent again", async () => {
    runs.submit.mockRejectedValue(new TypeError("Failed to fetch"));
    await open(handlers(), 600);
    await act(async () => shell.props.onFinish("time"));
    cleanup();
    await pass(SEND_AGAIN_MS * 3);
    expect(runs.submit).toHaveBeenCalledOnce();
  });

  it("what Karman answers is handed on: the plan's limit, not a lost connection", async () => {
    runs.submit.mockResolvedValue({ ok: false, error: "No more.", limit: true });
    const h = await open();
    await act(async () => shell.props.onFinish());
    expect(h.onError).toHaveBeenCalledExactlyOnceWith("No more.", true);
    expect(said()).toBeNull();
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
    expect(h.onError).toHaveBeenCalledExactlyOnceWith("No more.", true);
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

describe("a mistake set", () => {
  it("has no clock, no results, and the calculator on its Math questions only", async () => {
    const base = trial("2026-12-08T18:00:00.000Z") as { sections: object[] };
    const view = {
      ...base,
      kind: "practice-set",
      title: "Mistake set",
      scope: "review:log",
      sections: [
        {
          ...base.sections[0],
          seconds: null,
          questions: [q("q1"), { id: "q2", subject: "reading" }],
        },
      ],
    } as never;
    const no = vi.fn();
    render(
      <RunPlay view={view} seed="s" onFinished={no} onFinishing={no} onExit={no} onError={no} />
    );
    expect(shell.props).toMatchObject({
      mode: { grading: "end", clock: { kind: "none" } },
      section: "Mistake set",
      unit: "set",
      reviews: {},
      hasCalculator: true,
    });
    act(() => shell.props.onNavigate(1));
    expect(shell.props.hasCalculator).toBe(false);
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
