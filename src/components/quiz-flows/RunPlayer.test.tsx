// @vitest-environment jsdom
// A run whose every answer is in but whose finish is still being saved (the request that claimed it
// stopped, or a write failed) shows it is busy and asks again until it is finished: never an error,
// and a level check never shows its first module again (review of PR 411, 2026-12-06).
// Invented ids only.
import { useState } from "react";
import { act, cleanup, render, screen } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { playNet } from "@/test/play-net";
import type { RunView } from "@/lib/assembler/run-types";
import { sectionStart } from "@/lib/quiz/workspace";

const resume = vi.hoisted(() => vi.fn());
const submit = vi.hoisted(() => vi.fn());
const answer = vi.hoisted(() => vi.fn());
vi.mock("@/app/learn/quiz-run-actions", () => ({
  actionNoteAnswerSignals: vi.fn(),
  actionResumeRun: resume,
}));
vi.mock("@/app/learn/saved-question-actions", () => ({
  actionFlagForTutor: vi.fn(),
  actionRemoveTutorFlag: vi.fn(),
  actionQuizStudentState: vi.fn(async () => ({ hasTutor: false, saved: {} })),
  actionReportProblem: vi.fn(),
  actionSetBookmark: vi.fn(),
}));
vi.mock("next/navigation", () => ({ useRouter: () => ({ push: vi.fn(), refresh: vi.fn() }) }));
vi.mock("@/components/learn/quiz-shell/QuizShell", () => ({
  QuizShell: (p: {
    attemptKey: string;
    questions: { id: string }[];
    index: number;
    shuffleSeed?: string;
    submitting?: boolean;
    feedback?: React.ReactNode;
    onSelectAnswer(id: string, answer: string | null): void;
    onFinish(why?: "time"): void;
    onSubmit?(id: string, answer: string): void;
    onNavigate(i: number): void;
  }) => {
    // as the real one does: its clock starts when it opens, and goes on through a reload
    useState(() => sectionStart(p.attemptKey));
    return (
      <>
        <p>{`question screen ${p.questions[p.index]?.id}`}</p>
        <p data-testid="seed">{p.shuffleSeed}</p>
        <button type="button" onClick={() => p.onSelectAnswer(p.questions[0].id, null)}>
          clear the first
        </button>
        <button type="button" onClick={() => p.onSelectAnswer(p.questions[0].id, "A")}>
          pick the first
        </button>
        <button type="button" aria-busy={p.submitting} onClick={() => p.onFinish()}>
          submit section
        </button>
        <button type="button" onClick={() => p.onSubmit?.(p.questions[p.index].id, "A")}>
          answer it
        </button>
        <button type="button" onClick={() => p.onNavigate(p.index + 1)}>
          next question
        </button>
        <button type="button" onClick={() => p.onFinish("time")}>
          time runs out
        </button>
        {p.feedback}
      </>
    );
  },
}));
vi.mock("./RunEnd", () => ({ RunEnd: () => <p>the ending</p> }));
vi.mock("./FlowFrame", () => ({
  FlowFrame: ({ children }: { children: React.ReactNode }) => <main>{children}</main>,
  Message: ({
    title,
    text,
    action,
  }: {
    title: string;
    text: string;
    action?: { label: string; onClick(): void };
  }) => (
    <section>
      <h2>{title}</h2>
      <p>{text}</p>
      {action && (
        <button type="button" onClick={action.onClick}>
          {action.label}
        </button>
      )}
    </section>
  ),
}));

const { RunPlayer } = await import("./RunPlayer");
const { NOT_SENT } = await import("@/components/learn/quiz-shell/QuizAlert");
const { SEND_AGAIN_MS, SUBMIT_GIVES_UP_MS } = await import("@/lib/quiz/hand-in");

const full = (over: Partial<RunView> = {}): RunView => ({
  id: "00000000-0000-4000-8000-0000000000f1",
  kind: "diagnostic",
  title: "Level check",
  scope: null,
  grading: "end",
  startedAt: "2026-12-06T10:00:00Z",
  completedAt: null,
  sections: ["rw1", "rw2"].map((key) => ({
    key,
    title: key,
    subject: "reading" as const,
    seconds: 1920,
    total: 1,
    breakBefore: false,
    done: true,
    topics: {},
    questions: [{ id: `invented-${key}` } as RunView["sections"][number]["questions"][number]],
  })),
  // every section answered: none is open
  current: null,
  reviews: {},
  answered: 2,
  total: 2,
  result: null,
  finishing: true,
  ...over,
});

beforeEach(() => {
  vi.useFakeTimers();
  sessionStorage.clear();
  localStorage.clear();
  resume.mockReset();
});
afterEach(() => {
  cleanup();
  vi.useRealTimers();
});

const player = (initial: RunView) => (
  <RunPlayer
    user={{} as never}
    title="Level check"
    open={vi.fn()}
    initial={initial}
    exitHref="/dashboard/student"
  />
);

it("a level check still finishing shows it is busy, never module 1, then its ending", async () => {
  resume.mockResolvedValueOnce({ ok: true, value: full() }).mockResolvedValue({
    ok: true,
    value: full({ completedAt: "2026-12-06T11:00:00Z", finishing: undefined }),
  });
  render(player(full()));
  expect(screen.getByText("One moment.")).toBeTruthy();
  expect(screen.queryByText(/question screen/)).toBeNull();
  await act(() => vi.advanceTimersByTimeAsync(2000));
  // still finishing: busy again, no error, no module 1
  expect(screen.getByText("One moment.")).toBeTruthy();
  expect(screen.queryByText(/question screen/)).toBeNull();
  expect(screen.queryByText("Something went wrong")).toBeNull();
  await act(() => vi.advanceTimersByTimeAsync(2000));
  expect(screen.getByText("the ending")).toBeTruthy();
  expect(resume).toHaveBeenCalledTimes(2);
});

it("opened without the flag (no section open), it is still treated as finishing", async () => {
  resume.mockResolvedValue({
    ok: true,
    value: full({ completedAt: "2026-12-06T11:00:00Z", finishing: undefined }),
  });
  render(player(full({ finishing: undefined })));
  expect(screen.queryByText(/question screen/)).toBeNull();
  await act(() => vi.advanceTimersByTimeAsync(2000));
  expect(screen.getByText("the ending")).toBeTruthy();
});

it("never finished in time: the usual error with Try again, which asks again", async () => {
  resume.mockResolvedValue({ ok: true, value: full() });
  render(player(full()));
  await act(() => vi.advanceTimersByTimeAsync(2000 * 40));
  expect(screen.getByText("Something went wrong")).toBeTruthy();
  expect(screen.queryByText(/question screen/)).toBeNull();
  resume.mockResolvedValue({
    ok: true,
    value: full({ completedAt: "2026-12-06T11:00:00Z", finishing: undefined }),
  });
  await act(async () => screen.getByText("Try again").click());
  await act(() => vi.advanceTimersByTimeAsync(2000));
  expect(screen.getByText("the ending")).toBeTruthy();
});

/** A level check with two of its three questions answered. */
const partWay = () => {
  const at = "2026-12-06T10:05:00Z";
  const section = full().sections[0];
  const questions = ["a", "b", "c"].map((id) => ({
    ...section.questions[0],
    id: `invented-${id}`,
  }));
  const left = full({
    kind: "diagnostic",
    current: 0,
    finishing: undefined,
    sections: [{ ...section, done: false, total: 3, questions }],
    picked: { "invented-a": { answer: "B", at }, "invented-b": { answer: "C", at } },
  });
  return left;
};

it("a level check left part way opens on the first question with no answer, not on its first", () => {
  render(player(partWay()));
  expect(screen.getByText("question screen invented-c")).toBeTruthy();
});

describe("a level check's section handed in", () => {
  /** What Karman answers, over the section's own address; saving each answer is never in its way. */
  const net = playNet({ section: submit });
  beforeEach(() => {
    submit.mockReset();
    vi.stubGlobal("fetch", net);
  });
  afterEach(() => void vi.unstubAllGlobals());
  const button = () => screen.getByText("submit section");
  const pass = (ms: number) => act(() => vi.advanceTimersByTimeAsync(ms));
  const done = {
    ok: true,
    value: full({ completedAt: "2026-12-06T11:00:00Z", finishing: undefined }),
  };

  it("sends no answer for one that was crossed out, and says when it was not sent", async () => {
    let fail!: (e: Error) => void;
    submit.mockReturnValue(new Promise((_, no) => (fail = no)));
    render(player(partWay()));
    await act(async () => screen.getByText("clear the first").click());
    await act(async () => button().click());
    expect(button().getAttribute("aria-busy")).toBe("true");
    expect(submit.mock.calls[0][0]).toMatchObject({
      answers: { "invented-b": "C" },
      given: { "invented-a": expect.any(String) },
    });
    await act(async () => fail(new Error("offline")));
    expect(button().getAttribute("aria-busy")).toBe("false");
    expect(screen.getByRole("alert").textContent).toBe(NOT_SENT);
  });

  it("counts the section's time as its clock does: through reloads, not past its limit", async () => {
    submit.mockReturnValue(new Promise(() => {}));
    const reload = async (closedFor: number) => {
      cleanup();
      await pass(closedFor * 1000);
      render(player(partWay()));
    };
    const sent = async () => {
      await act(async () => screen.getByText("time runs out").click());
      return submit.mock.calls.at(-1)![0].seconds;
    };
    render(player(partWay()));
    await pass(300_000);
    await reload(20);
    await pass(100_000);
    expect(await sent()).toBe(420);
    await reload(10);
    await pass(70_000);
    expect(await sent()).toBe(500);
    // found again the next morning
    await reload(40_000);
    expect(await sent()).toBe(1920);
  });

  it("starts at nothing in another level check, and after the break", async () => {
    submit.mockReturnValue(new Promise(() => {}));
    const first = partWay();
    render(player(first));
    await pass(300_000);
    cleanup();
    const [a, b] = full().sections;
    const math = { ...b, done: false, breakBefore: true };
    render(player({ ...first, sections: [{ ...a, done: true }, math], current: 1, picked: {} }));
    await pass(600_000);
    await act(async () => screen.getByText(/^Start /).click());
    await pass(50_000);
    // a reload in the middle of Math goes back to its question, never to the break: its clock is running
    cleanup();
    render(player({ ...first, sections: [{ ...a, done: true }, math], current: 1, picked: {} }));
    expect(screen.queryByText(/^Start /)).toBeNull();
    await act(async () => button().click());
    expect(submit.mock.calls.at(-1)![0].seconds).toBe(50);
    cleanup();
    render(player({ ...partWay(), id: "00000000-0000-4000-8000-0000000000f2" }));
    await pass(9_000);
    await act(async () => button().click());
    expect(submit.mock.calls.at(-1)![0].seconds).toBe(9);
  });

  it("gives up after its limit, and Submit sends the same answers again", async () => {
    submit.mockReturnValue(new Promise(() => {}));
    render(player(partWay()));
    await act(async () => button().click());
    await pass(SUBMIT_GIVES_UP_MS - 1);
    expect(screen.queryByRole("alert")).toBeNull();
    await pass(1);
    expect(screen.getByRole("alert").textContent).toBe(NOT_SENT);
    submit.mockResolvedValue(done);
    await act(async () => button().click());
    expect(submit.mock.calls[1][0].answers).toEqual({ "invented-a": "B", "invented-b": "C" });
    expect(screen.getByText("the ending")).toBeTruthy();
  });

  it("time up: it is sent again by itself until it arrives", async () => {
    submit.mockRejectedValue(new TypeError("Failed to fetch"));
    render(player(partWay()));
    await act(async () => screen.getByText("time runs out").click());
    expect(screen.getByRole("alert").textContent).toBe(NOT_SENT);
    submit.mockResolvedValue(done);
    await pass(SEND_AGAIN_MS);
    expect(submit).toHaveBeenCalledTimes(2);
    expect(screen.getByText("the ending")).toBeTruthy();
  });

  it("time up while one is on its way: sent again as the section stood when the clock ran out", async () => {
    submit.mockReturnValue(new Promise(() => {}));
    render(player(partWay()));
    await act(async () => button().click());
    await act(async () => screen.getByText("clear the first").click());
    await act(async () => screen.getByText("time runs out").click());
    submit.mockResolvedValue(done);
    await pass(SUBMIT_GIVES_UP_MS + SEND_AGAIN_MS);
    expect(submit.mock.calls.map(([sent]) => sent.answers)).toEqual([
      { "invented-a": "B", "invented-b": "C" },
      { "invented-b": "C" },
    ]);
    expect(screen.getByText("the ending")).toBeTruthy();
  });

  it("time up: something that failed is asked again, and a refusal is said", async () => {
    submit.mockResolvedValue({ ok: false, error: "Not finished.", passing: true });
    render(player(partWay()));
    await act(async () => screen.getByText("time runs out").click());
    await pass(SEND_AGAIN_MS);
    expect(submit).toHaveBeenCalledTimes(2);
    submit.mockResolvedValue({ ok: false, error: "Already answered in another tab." });
    await pass(SEND_AGAIN_MS * 3);
    expect(submit).toHaveBeenCalledTimes(3);
    expect(screen.getByRole("alert").textContent).toBe("Already answered in another tab.");
  });
});

it.each(["instant", "end"] as const)(
  "graded %s, the choices are ordered as the Mistake Log will show them, only when asked",
  (grading) => {
    const open = full({ grading, finishing: undefined, current: 0, answered: 0 });
    const shown = render(<RunPlayer {...player(open).props} shuffleSeed="a-student" />);
    expect(screen.getByTestId("seed").textContent).toBe("a-student");
    shown.unmount();
    render(player(open));
    expect(screen.getByTestId("seed").textContent).toBe("");
  }
);

it("a question that only comes when Next asks for one starts at nothing", async () => {
  const [section] = full().sections;
  const questions = ["a", "b"].map((id) => ({ ...section.questions[0], id: `invented-${id}` }));
  const view = (count: number) =>
    full({
      kind: "practice-set",
      grading: "instant",
      finishing: undefined,
      current: 0,
      sections: [{ ...section, done: false, total: 2, questions: questions.slice(0, count) }],
      reviews: { "invented-a": { questionId: "invented-a", isCorrect: true } as never },
    });
  // the first is answered, and the one after it did not come along
  render(player(view(1)));
  await act(() => vi.advanceTimersByTimeAsync(40_000));
  resume.mockResolvedValue({ ok: true, value: view(2) });
  await act(async () => screen.getByText("next question").click());
  expect(screen.getByText("question screen invented-b")).toBeTruthy();
  await act(() => vi.advanceTimersByTimeAsync(8_000));
  vi.stubGlobal("fetch", playNet({ answer }));
  answer.mockResolvedValue({ ok: false, error: "refused" });
  await act(async () => screen.getByText("answer it").click());
  expect(answer.mock.calls.at(-1)![0]).toMatchObject({ questionId: "invented-b", seconds: 8 });
});

it("the first part handed in on another device: said within seconds, and Continue opens the part that runs", async () => {
  const at = (current: number) => {
    const sections = full().sections.map((s, i) => ({ ...s, done: i < current }));
    return full({ finishing: undefined, answered: current, current, sections });
  };
  vi.stubGlobal("fetch", playNet({}));
  render(player(at(0)));
  resume.mockResolvedValue({ ok: true, value: at(1) });
  await act(() => vi.advanceTimersByTimeAsync(16_000));
  // nothing was answered here since: nothing is asked
  expect(resume).not.toHaveBeenCalled();
  await act(async () => screen.getByText("pick the first").click());
  await act(() => vi.advanceTimersByTimeAsync(16_000));
  expect(screen.getByText("rw1 is done")).toBeTruthy();
  expect(screen.getByText(/Answers given here after that do not count\./)).toBeTruthy();
  await act(async () => screen.getByText("Continue").click());
  // it said that the second part was done too, again and again (blind test, 2027-01-01)
  expect(screen.queryByText("rw2 is done")).toBeNull();
  expect(screen.getByText("question screen invented-rw2")).toBeTruthy();
});
