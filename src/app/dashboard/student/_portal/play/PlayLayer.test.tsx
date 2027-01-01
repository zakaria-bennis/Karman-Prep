// @vitest-environment jsdom
// The layer's `handedIn` shortcut: a Daily 10 whose read the start page already made (usePlay hands
// it in as `starting`) plays at once, even while Clerk has not loaded; one with nothing handed in
// waits for Clerk, and a Try again never reuses the handed-in read.
import { act, cleanup, render, screen } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import type { PlayRequest } from "./usePlay";

const clerk = vi.hoisted(() => ({ ready: false, who: undefined as string | null | undefined }));
const open = vi.hoisted(() => vi.fn());
const begin = vi.hoisted(() => vi.fn());
vi.mock("./useClerkWho", () => ({
  useClerkWho: () => clerk,
  waitsForClerk: (kind: string) => kind === "daily",
}));
const again = vi.hoisted(() => vi.fn());
vi.mock("./openActivity", () => ({
  openActivity: open,
  reopenActivity: vi.fn(),
  reopenRun: again,
}));
vi.mock("./readPlay", () => ({ readPlay: vi.fn(async () => ({ ok: false })) }));
const coins = vi.hoisted(() => vi.fn());
vi.mock("@/app/learn/play-actions", () => ({
  actionFinishStrategy: coins,
  actionBeginTrial: begin,
}));
const resume = vi.hoisted(() => vi.fn());
vi.mock("@/app/learn/remix-actions", () => ({ actionOpenRemix: vi.fn() }));
vi.mock("@/app/learn/question-ask-actions", () => ({ actionAnswerLooksWrong: vi.fn() }));
vi.mock("@/app/learn/quiz-run-actions", () => ({ actionResumeRun: resume }));
const refresh = vi.hoisted(() => vi.fn());
vi.mock("next/navigation", () => ({ useRouter: () => ({ replace: refresh, push: vi.fn() }) }));
vi.mock("gsap", () => ({
  default: {
    timeline: () => ({ fromTo: vi.fn(), kill: vi.fn() }),
    fromTo: () => ({ kill: vi.fn() }),
    to: () => ({ kill: vi.fn() }),
    set: vi.fn(),
  },
}));
vi.mock("@/lib/painting/motion", () => ({ prefersStill: () => true }));
vi.mock("@/lib/analytics/speed", () => ({ speedStart: vi.fn(), speedEnd: vi.fn() }));
vi.mock("@/components/portal/fonts", () => ({ portalFontVars: "" }));
vi.mock("@/components/learn/quiz-shell/QuizWorld", () => ({ QuizWorld: () => null }));
vi.mock("./LocalPlay", () => ({
  LocalPlay: ({
    topic,
    onProgress,
    onExit,
    onFinished,
  }: {
    topic: string;
    onProgress(answered: number, total: number): void;
    onExit(): void;
    onFinished(right: boolean[], answers: null[]): void;
  }) => (
    <>
      <p>{`playing ${topic}`}</p>
      <button type="button" onClick={() => onProgress(4, 10)}>
        answer four
      </button>
      <button type="button" onClick={onExit}>
        leave
      </button>
      <button type="button" onClick={() => onFinished([true], [null])}>
        finish
      </button>
    </>
  ),
}));
vi.mock("./RunPlay", () => ({
  RunPlay: ({
    view,
    onFinishing,
    onError,
  }: {
    view: unknown;
    onFinishing(view: unknown): void;
    onError(text: string): void;
  }) => (
    <>
      <button
        type="button"
        data-view={JSON.stringify(view)}
        onClick={() => onFinishing({ id: "r1" })}
      >
        playing run
      </button>
      <button type="button" onClick={() => onError("We could not reach Karman.")}>
        fail
      </button>
    </>
  ),
}));
vi.mock("./ChallengePlay", () => ({ ChallengePlay: () => null }));
vi.mock("./ActivityEnd", () => ({
  ActivityEnd: ({
    view,
    actions,
  }: {
    view: { streak?: { days: number }; coins: number };
    actions: { review?(): void; next?: { name: string; go(): void } | null };
  }) => (
    <>
      <output>streak {view.streak?.days ?? "not said"}</output>
      <output>{`${view.coins} coins`}</output>
      <button type="button" onClick={actions.review}>
        review
      </button>
      {actions.next && (
        <button type="button" onClick={actions.next.go}>
          {`next ${actions.next.name}`}
        </button>
      )}
    </>
  ),
}));

const portal = vi.hoisted(() => ({ now: null as object | null }));
vi.mock("../portalData", () => ({ usePortalData: () => portal.now, useStreak: () => 6 }));

const { fewQuestionsMessage } = await import("@/lib/assembler/plan-limit");
const { PlayLayer } = await import("./PlayLayer");
const { countsAsDone } = await import("./playPhase");
const { closeUpgrade, useUpgrade } = await import("../upgradeStore");
const { tookTask, useAskedTask } = await import("../nextTask");

/** A signed-in student with nothing done today, and no list of their own but the Daily 10. */
const account = (over: object = {}) => ({
  planId: "pro",
  viewer: "u",
  access: { questionsLeft: null, maxDifficulty: 7 },
  today: { dailyDone: false, challengeDone: false, kept: false as boolean | null },
  streak: 6,
  homework: { work: [] },
  reinforce: [],
  skills: {},
  ...over,
});

const daily = { kind: "daily" } as const;
const press = async (name: string) => act(async () => screen.getByRole("button", { name }).click());
const opened = (title: string) => Promise.resolve({ kind: "local" as const, questions: [], title });

beforeEach(() => {
  clerk.ready = false;
  clerk.who = undefined;
  open.mockReset();
  again.mockReset();
  begin.mockReset();
});
afterEach(() => {
  cleanup();
  portal.now = null;
});

it("says how far they got when it is left early, and that it was done once its ending came", async () => {
  const onClose = vi.fn();
  render(<PlayLayer request={daily} starting={opened("ten")} onClose={onClose} />);
  await press("Start Daily 10");
  await press("answer four");
  await press("leave");
  expect(onClose).toHaveBeenLastCalledWith(false, { answered: 4, total: 10 }, false);
  // done, then a review of it left half way: the Daily 10 is still done
  await press("finish");
  open.mockReturnValue(opened("its mistakes"));
  await press("review");
  expect(screen.getByText("playing its mistakes")).toBeTruthy();
  await press("leave");
  expect(onClose.mock.lastCall![0]).toBe(true);
});

it("says the new streak on the first task finished today, whatever it is, and only then", async () => {
  const says = async (kept: boolean | null) => {
    portal.now = account({ today: { dailyDone: false, challengeDone: false, kept } });
    render(
      <PlayLayer
        request={{ kind: "set", skillId: "k", skill: "K" }}
        starting={opened("a set")}
        onClose={() => {}}
      />
    );
    await act(async () => {});
    await press("finish");
    const line = screen.getByText(/^streak/).textContent;
    cleanup();
    return line;
  };
  expect(await says(false)).toBe("streak 7");
  expect(await says(true)).toBe("streak not said");
  // unread: nothing is made up
  expect(await says(null)).toBe("streak not said");
});

it("leads on from an ending: closes this one, then opens the next, as the page or the account says", async () => {
  const order: string[] = [];
  const next = { name: "Percentages", go: () => order.push("next") };
  const onClose = () => order.push("closed");
  const set = { kind: "set", skillId: "k", skill: "K" } as const;
  render(
    <PlayLayer request={set} starting={opened("a set")} actions={{ next }} onClose={onClose} />
  );
  await act(async () => {});
  await press("finish");
  // pressed twice: the second press used to close what the first had opened
  const button = screen.getByRole("button", { name: "next Percentages" });
  await act(async () => {
    button.click();
    button.click();
  });
  expect(order).toEqual(["closed", "next"]);
  cleanup();
  // started from the Library: the account knows the day
  portal.now = account();
  const Asked = () => <output>{useAskedTask() ?? "nothing"}</output>;
  render(
    <>
      <PlayLayer request={set} starting={opened("a set")} onClose={onClose} />
      <Asked />
    </>
  );
  await act(async () => {});
  await press("finish");
  await press("next Challenge");
  expect(screen.getByText("challenge")).toBeTruthy();
  act(() => tookTask());
  cleanup();
  // the page that knows nothing is left has the last word
  render(
    <PlayLayer
      request={set}
      starting={opened("a set")}
      actions={{ next: null }}
      onClose={onClose}
    />
  );
  await act(async () => {});
  await press("finish");
  expect(screen.queryByRole("button", { name: /^next/ })).toBeNull();
});

it("opens the offer by itself at the plan's limit, as the Daily 10 does", async () => {
  refresh.mockClear();
  const onClose = vi.fn();
  portal.now = account({ planId: "free" });
  const limit = { error: "You have used the Free plan's 50 questions.", limit: true };
  const Sheet = () => <output>{useUpgrade() ?? "shut"}</output>;
  render(
    <>
      <PlayLayer
        request={{ kind: "set", skillId: "k", skill: "K" }}
        starting={Promise.resolve(limit)}
        onClose={onClose}
      />
      <Sheet />
    </>
  );
  await act(async () => {});
  expect(screen.queryByRole("button", { name: "Try again" })).toBeNull();
  expect(onClose).toHaveBeenCalled();
  expect(screen.getByText("questions")).toBeTruthy();
  // reading the page again could load it anew, and take the offer with it
  expect(refresh).not.toHaveBeenCalled();
  act(() => closeUpgrade());
});

it("with too few free questions left for a time trial, says how many and opens the plain upgrade", async () => {
  portal.now = account({ planId: "free" });
  const text = fewQuestionsMessage(1, 5);
  const Sheet = () => <output>{useUpgrade() ?? "shut"}</output>;
  render(
    <>
      <PlayLayer
        request={{ kind: "set", skillId: "k", skill: "K" }}
        starting={Promise.resolve({ error: text, limit: true })}
        onClose={vi.fn()}
      />
      <Sheet />
    </>
  );
  await act(async () => {});
  expect(screen.getByText(text)).toBeTruthy();
  await press("Start my free trial");
  expect(screen.getByText("plan")).toBeTruthy();
  act(() => closeUpgrade());
});

it("plays a Daily 10 read handed in by its start page at once, before Clerk has loaded", async () => {
  render(<PlayLayer request={daily} starting={opened("handed in")} onClose={() => {}} />);
  await press("Start Daily 10");
  expect(screen.getByText("playing handed in")).toBeTruthy();
  expect(open).not.toHaveBeenCalled();
});

// Keep going opened a card that said Start and "Ten questions", as if nothing was done (gap G168, 2026-12-30)
it("a half-done Daily 10's placard says how many are done, and its button keeps going", async () => {
  portal.now = account({ begun: { daily: { answered: 4, total: 10 } } });
  render(<PlayLayer request={daily} starting={opened("the rest")} onClose={() => {}} />);
  const card = screen.getByRole("dialog", { name: "Daily 10" });
  expect(card.textContent).toContain("4 of 10 done");
  expect(card.textContent).not.toContain("Ten questions");
  expect(card.querySelectorAll("i[data-ahead]")).toHaveLength(6);
  await press("Keep going");
  expect(screen.getByText("playing the rest")).toBeTruthy();
});

it("holds a Daily 10 with nothing handed in until Clerk has loaded", async () => {
  open.mockReturnValue(opened("read here"));
  const view = render(<PlayLayer request={daily} onClose={() => {}} />);
  await act(async () => {});
  expect(open).not.toHaveBeenCalled();
  expect(screen.queryByText(/playing/)).toBeNull();
  clerk.ready = true;
  clerk.who = "user_a";
  view.rerender(<PlayLayer request={daily} onClose={() => {}} />);
  await act(async () => {});
  expect(open).toHaveBeenCalledExactlyOnceWith(daily, "user_a");
  expect(screen.queryByText(/playing/)).toBeNull();
  await press("Start Daily 10");
  expect(screen.getByText("playing read here")).toBeTruthy();
});

it("opens every other activity at once, Clerk or not", async () => {
  open.mockReturnValue(opened("a set"));
  const set = { kind: "set", skillId: "k", skill: "K" } as const;
  render(<PlayLayer request={set} onClose={() => {}} />);
  await act(async () => {});
  expect(open).toHaveBeenCalledExactlyOnceWith(set, undefined);
});

describe("a run whose finish is still being saved (review of PR 411, 2026-12-06)", () => {
  const set = { kind: "set", skillId: "k", skill: "K" } as const;
  const run = (view: object) => Promise.resolve({ kind: "run" as const, view, seed: "s" });
  beforeEach(() => {
    vi.useFakeTimers();
    resume.mockReset();
    resume.mockResolvedValue({ ok: true, value: { id: "r1", completedAt: null, finishing: true } });
  });
  afterEach(() => vi.useRealTimers());

  it("after the last answer: the quiz stays under a spinner and it asks again, no error at once", async () => {
    open.mockReturnValue(run({ id: "r1", completedAt: null, grading: "instant", current: 0 }));
    render(<PlayLayer request={set} onClose={() => {}} />);
    await act(async () => {});
    await act(async () => screen.getByText("playing run").click());
    expect(screen.getByRole("status")).toBeTruthy();
    expect(screen.getByText("playing run")).toBeTruthy();
    await act(() => vi.advanceTimersByTimeAsync(2000 * 3));
    expect(resume).toHaveBeenCalledTimes(3);
    expect(screen.queryByRole("alert")).toBeNull();
    // never finished in time: the usual error with Try again
    await act(() => vi.advanceTimersByTimeAsync(2000 * 40));
    expect(screen.getByRole("alert").textContent).toContain("We could not reach Karman.");
  });

  it("reopened while finishing (a time trial with no open section): it waits, never replays it", async () => {
    open.mockReturnValue(run({ id: "r1", completedAt: null, grading: "end", current: null }));
    render(<PlayLayer request={set} onClose={() => {}} />);
    await act(async () => {});
    expect(screen.queryByText("playing run")).toBeNull();
    expect(screen.getByText("Getting your questions ready")).toBeTruthy();
    await act(() => vi.advanceTimersByTimeAsync(2000 * 2));
    expect(resume).toHaveBeenCalledTimes(2);
    expect(screen.queryByText("playing run")).toBeNull();
  });
});

it("a review whose answer was not saved goes on where it was, never as a new review", async () => {
  const review: PlayRequest = { kind: "review", questionIds: ["q1", "q2"] };
  const mine = { id: "r7", completedAt: null, grading: "instant", current: 0 };
  const run = () => Promise.resolve({ kind: "run" as const, view: mine, seed: "s" });
  again.mockReturnValue(run());
  open.mockReturnValue(run());
  render(<PlayLayer request={review} onClose={() => {}} />);
  await act(async () => {});
  await press("fail");
  await press("Try again");
  expect(again).toHaveBeenCalledExactlyOnceWith(
    expect.objectContaining({ view: expect.objectContaining({ id: "r7" }) }),
    review
  );
  expect(open).toHaveBeenCalledOnce();
  expect(screen.getByText("playing run")).toBeTruthy();
});

describe("a skill set of fewer than eight, a Free plan's last questions", () => {
  const set: PlayRequest = { kind: "set", skillId: "k", skill: "Percentages" };
  const start = async (total: number, answered = 0) => {
    const view = { id: "r8", completedAt: null, grading: "instant", current: 0, total, answered };
    open.mockReturnValue(Promise.resolve({ kind: "run" as const, view, seed: "s" }));
    render(<PlayLayer request={set} onClose={() => {}} />);
    await act(async () => {});
  };

  it("says before it starts that it can't raise the level", async () => {
    await start(5);
    const card = screen.getByRole("dialog", { name: "Skill set" });
    expect(card.textContent).toContain("Percentages");
    expect(
      screen.getByText("This set has 5 questions, so it can\u2019t raise your level.")
    ).toBeTruthy();
    expect(screen.queryByText("playing run")).toBeNull();
    await press("Start skill set");
    expect(screen.getByText("playing run")).toBeTruthy();
  });

  it("says one question as one", async () => {
    await start(1);
    expect(
      screen.getByText("This set has 1 question, so it can\u2019t raise your level.")
    ).toBeTruthy();
  });

  it("a full set, or a short one half done, opens straight onto its questions", async () => {
    await start(8);
    expect(screen.getByText("playing run")).toBeTruthy();
    cleanup();
    await start(5, 2);
    expect(screen.getByText("playing run")).toBeTruthy();
  });
});

it("a time trial is a finished task from half its questions answered", () => {
  const end = (answered: number, total: number, activity = "trial") =>
    countsAsDone({ activity, answered, total } as never);
  expect([end(0, 15), end(7, 15), end(8, 15), end(11, 22)]).toEqual([false, false, true, true]);
  // a mistake set has its own rule (study-plan/store.ts)
  expect(end(1, 10, "review")).toBe(true);
});

describe("a strategy quiz's coins", () => {
  const quiz: PlayRequest = {
    kind: "strategy",
    skillId: "k",
    skill: "K",
    questions: [],
    keep: "abcd1234",
  };
  const paid = { ok: true, value: { coins: 12, lines: [], walletBefore: 5, multiplier: 1 } };
  const play = async () => {
    render(<PlayLayer request={quiz} starting={opened("its quiz")} onClose={() => {}} />);
    await act(async () => {});
    await press("finish");
  };
  const wait = (ms: number) => act(() => vi.advanceTimersByTimeAsync(ms));
  beforeEach(() => {
    vi.useFakeTimers();
    coins.mockReset();
  });
  afterEach(() => vi.useRealTimers());

  it("are asked for again after a dropped connection, once however often Finish is pressed", async () => {
    coins.mockRejectedValueOnce(new Error("offline")).mockResolvedValue(paid);
    await play();
    await press("finish");
    expect(coins).toHaveBeenCalledOnce();
    expect(screen.getByRole("status")).toBeTruthy();
    expect(screen.queryByText(/coins$/)).toBeNull();
    await wait(1500);
    expect(coins).toHaveBeenCalledTimes(2);
    expect(screen.getByText("12 coins")).toBeTruthy();
  });

  it("out of reach: it says so, and Try again sends the same answers", async () => {
    coins.mockRejectedValue(new Error("offline"));
    await play();
    await wait(6000);
    expect(screen.getByRole("alert").textContent).toContain("We could not reach Karman.");
    const sent = coins.mock.calls[0][0];
    // one name for this finish, so coins paid already are shown and not counted as a second quiz
    expect(sent.ask).toMatch(/^[0-9a-f-]{36}$/);
    expect(coins.mock.calls.every(([again]) => again.ask === sent.ask)).toBe(true);
    coins.mockReset().mockResolvedValue(paid);
    await press("Try again");
    await wait(0);
    expect(coins).toHaveBeenCalledExactlyOnceWith(sent);
    expect(open).not.toHaveBeenCalled();
    expect(screen.getByText("12 coins")).toBeTruthy();
  });

  it("offline: sent by itself once the connection is back", async () => {
    vi.spyOn(window.navigator, "onLine", "get").mockReturnValue(false);
    coins.mockRejectedValue(new TypeError("Failed to fetch"));
    await play();
    await wait(6000);
    expect(screen.getByRole("button", { name: "Try again" })).toBeTruthy();
    coins.mockReset().mockResolvedValue(paid);
    vi.restoreAllMocks();
    await act(async () => void window.dispatchEvent(new Event("online")));
    await wait(0);
    expect(coins).toHaveBeenCalledOnce();
    expect(screen.getByText("12 coins")).toBeTruthy();
  });

  it("refused by Karman: the ending still comes", async () => {
    coins.mockResolvedValue({ ok: false, error: "No." });
    await play();
    await wait(6000);
    expect(screen.getByText("0 coins")).toBeTruthy();
  });
});

describe("the bad moments: a slow start and a lost connection", () => {
  const set = { kind: "set", skillId: "k", skill: "K" } as const;
  const connection = (onLine: boolean) => {
    Object.defineProperty(window.navigator, "onLine", { configurable: true, value: onLine });
    window.dispatchEvent(new Event(onLine ? "online" : "offline"));
  };
  beforeEach(() => vi.useFakeTimers());
  afterEach(() => {
    connection(true);
    vi.useRealTimers();
  });

  it("a start that runs long offers the way back", async () => {
    open.mockReturnValue(new Promise(() => {}));
    const onClose = vi.fn();
    render(<PlayLayer request={set} onClose={onClose} />);
    await act(async () => {});
    expect(screen.queryByText("This is taking longer than usual.")).toBeNull();
    await act(() => vi.advanceTimersByTimeAsync(6000));
    expect(screen.getByText("This is taking longer than usual.")).toBeTruthy();
    await act(async () => screen.getByRole("button", { name: "Back" }).click());
    expect(onClose).toHaveBeenCalledOnce();
  });

  it("a start that never answers is asked for again at a press", async () => {
    open.mockReturnValueOnce(new Promise(() => {}));
    render(<PlayLayer request={set} onClose={() => {}} />);
    await act(() => vi.advanceTimersByTimeAsync(6000));
    open.mockReturnValue(opened("the second ask"));
    await act(async () => screen.getByRole("button", { name: "Try again" }).click());
    await act(async () => {});
    expect(open).toHaveBeenCalledTimes(2);
    expect(screen.getByText("playing the second ask")).toBeTruthy();
  });

  it("with no connection it says so, and opens by itself once the connection is back", async () => {
    connection(false);
    open.mockRejectedValueOnce(new TypeError("Failed to fetch"));
    render(<PlayLayer request={set} onClose={() => {}} />);
    await act(async () => {});
    expect(screen.getByRole("alert").textContent).toContain("You're offline.");
    expect(screen.queryByRole("button", { name: "Try again" })).toBeNull();
    expect(screen.getByRole("button", { name: "Back" })).toBeTruthy();
    open.mockReturnValue(opened("after the gap"));
    await act(async () => connection(true));
    await act(async () => {});
    expect(open).toHaveBeenCalledTimes(2);
    expect(screen.getByText("playing after the gap")).toBeTruthy();
  });

  it("a failure with a connection keeps Try again", async () => {
    open.mockRejectedValueOnce(new Error("boom"));
    render(<PlayLayer request={set} onClose={() => {}} />);
    await act(async () => {});
    expect(screen.getByRole("alert").textContent).toContain("We could not reach Karman.");
    expect(screen.getByRole("button", { name: "Try again" })).toBeTruthy();
  });
});

describe("under its placard", () => {
  const math = { kind: "section", section: "Math" } as const;
  const trial = { kind: "trial", scope: math } as const;
  const view = (over: object = {}) => ({
    id: "11111111-1111-4111-8111-111111111111",
    completedAt: null,
    grading: "end",
    current: 0,
    reviews: {},
    startedAt: "2026-12-22T08:00:00.000Z",
    total: 18,
    sections: [{ seconds: 1546 }],
    trial: { multiplier: 0.9, bar: 0.7, waiting: true },
    ...over,
  });
  const run = (v: object) =>
    Promise.resolve({ kind: "run" as const, view: v, seed: "s", offset: 0 });
  const shownView = () =>
    JSON.parse(screen.getByText("playing run").getAttribute("data-view")!) as { startedAt: string };

  it("a time trial says its level and its goal, and its clock starts on Start", async () => {
    open.mockReturnValue(run(view()));
    begin.mockResolvedValue({ ok: true, value: { startedAt: new Date().toISOString() } });
    render(<PlayLayer request={trial} onClose={() => {}} />);
    await act(async () => {});
    const placard = screen.getByRole("dialog", { name: "Time trial" });
    expect(screen.getByLabelText("Level 2 of 3")).toBeTruthy();
    expect([...placard.querySelectorAll("li")].map((li) => li.textContent)).toEqual([
      "18questions",
      "25:46minutes",
      "70%accuracy",
    ]);
    expect(placard.textContent).not.toContain("×");
    expect(screen.queryByText("playing run")).toBeNull();
    expect(begin).not.toHaveBeenCalled();
    const before = Date.now();
    await press("Start time trial");
    expect(Date.parse(shownView().startedAt)).toBeGreaterThanOrEqual(before);
    expect(begin).toHaveBeenCalledExactlyOnceWith({ runId: view().id });
  });

  it("Start pressed before the questions are here goes on by itself when they are", async () => {
    let arrive!: (o: unknown) => void;
    open.mockReturnValue(new Promise((r) => (arrive = r)));
    begin.mockResolvedValue({ ok: true, value: { startedAt: new Date().toISOString() } });
    render(<PlayLayer request={trial} onClose={() => {}} />);
    await press("Start time trial");
    expect(screen.getByRole("button", { name: "One moment" })).toBeTruthy();
    expect(screen.queryByText("Getting your questions ready")).toBeNull();
    await act(async () => arrive(await run(view())));
    expect(screen.getByText("playing run")).toBeTruthy();
    expect(begin).toHaveBeenCalledOnce();
  });

  it("begun on another device since this page was opened: its clock and answers, never a full one", async () => {
    open.mockReturnValue(run(view()));
    const startedAt = new Date(Date.now() - 120_000).toISOString();
    begin.mockResolvedValue({ ok: true, value: { startedAt } });
    again.mockReturnValueOnce(run(view({ startedAt, trial: { multiplier: 0.9, bar: 0.7 } })));
    render(<PlayLayer request={trial} onClose={() => {}} />);
    await act(async () => {});
    await press("Start time trial");
    expect(shownView().startedAt).toBe(startedAt);
  });

  it("a round whose clock is already running goes straight on", async () => {
    open.mockReturnValue(run(view({ trial: { multiplier: 1, bar: 0.7 } })));
    render(<PlayLayer request={trial} onClose={() => {}} />);
    await act(async () => {});
    expect(shownView().startedAt).toBe("2026-12-22T08:00:00.000Z");
    expect(begin).not.toHaveBeenCalled();
  });

  it("a round whose submit failed goes back to the same round, however often it is tried", async () => {
    const mine = view({ trial: { multiplier: 1, bar: 0.7 } });
    open.mockReturnValue(run(mine));
    render(<PlayLayer request={trial} onClose={() => {}} />);
    await act(async () => {});
    await press("fail");
    again.mockResolvedValueOnce({ error: "We could not reach Karman." });
    await press("Try again");
    again.mockReturnValueOnce(run(mine));
    await press("Try again");
    expect(again).toHaveBeenCalledTimes(2);
    expect(again.mock.calls[1][0]).toMatchObject({ view: { id: mine.id } });
    // never a new round, and its clock is its own
    expect(open).toHaveBeenCalledOnce();
    expect(shownView().startedAt).toBe("2026-12-22T08:00:00.000Z");
    expect(begin).not.toHaveBeenCalled();
  });

  it("one left half done waits for Start too: the placard never leaves by itself", async () => {
    const half = {
      trial: undefined,
      grading: "instant",
      answered: 2,
      reviews: { q1: { isCorrect: false }, q2: { isCorrect: true } },
    };
    open.mockReturnValue(run(view(half)));
    render(<PlayLayer request={{ kind: "endless", scope: math }} onClose={() => {}} />);
    await act(async () => {});
    expect(screen.queryByText("playing run")).toBeNull();
    // its hearts are the ones it has left
    expect(screen.getByRole("img", { name: "Two hearts left" })).toBeTruthy();
    await press("Keep going");
    expect(screen.getByText("playing run")).toBeTruthy();
  });

  it("endless shows three hearts, no best run when there is none, and Escape leaves", async () => {
    open.mockReturnValue(run(view({ trial: undefined, grading: "instant" })));
    const onClose = vi.fn();
    render(<PlayLayer request={{ kind: "endless", scope: math }} onClose={onClose} />);
    await act(async () => {});
    expect(screen.getByRole("img", { name: "Three hearts" })).toBeTruthy();
    expect(screen.getByText(/^Endless questions\./)).toBeTruthy();
    expect(screen.queryByText(/best run/)).toBeNull();
    await act(async () => {
      window.dispatchEvent(new KeyboardEvent("keydown", { key: "Escape" }));
    });
    expect(onClose).toHaveBeenCalledExactlyOnceWith(false, undefined, false);
  });
});
