// @vitest-environment jsdom
// A reload while an activity is open (Safari killing the page after a pinch, founder's recording
// 2026-12-08): the layer reopens it straight onto its question, keeps it while it is on screen, and
// lets it go at its ending, on Exit, or when it is left. A run finished or not this student's closes
// the layer without a word.
import { act, cleanup, render, screen } from "@testing-library/react";
import { afterAll, afterEach, beforeEach, expect, it, vi } from "vitest";

const clerk = vi.hoisted(() => ({ ready: true, who: "user_a" }));
const portal = vi.hoisted(() => ({
  viewer: "user_a" as string | undefined,
  rewards: { coins: 0 },
  planId: "pro",
  access: { questionsLeft: null },
  today: { dailyDone: true, challengeDone: true, kept: true },
  homework: null,
}));
vi.mock("../portalData", () => ({ usePortalData: () => portal, useStreak: () => 0 }));
const open = vi.hoisted(() => vi.fn());
const begin = vi.hoisted(() => vi.fn());
const reopen = vi.hoisted(() => vi.fn());
vi.mock("./useClerkWho", () => ({ useClerkWho: () => clerk, waitsForClerk: () => false }));
vi.mock("./openActivity", () => ({ openActivity: open, reopenActivity: reopen }));
vi.mock("./readPlay", () => ({ readPlay: vi.fn(async () => ({ ok: false })) }));
vi.mock("@/app/learn/play-actions", () => ({
  actionFinishStrategy: vi.fn(),
  actionBeginTrial: begin,
}));
vi.mock("@/app/learn/remix-actions", () => ({ actionOpenRemix: vi.fn() }));
vi.mock("@/app/learn/question-ask-actions", () => ({ actionAnswerLooksWrong: vi.fn() }));
vi.mock("@/app/learn/quiz-run-actions", () => ({ actionResumeRun: vi.fn() }));
vi.mock("next/navigation", () => ({ useRouter: () => ({ replace: vi.fn(), push: vi.fn() }) }));
vi.mock("gsap", () => ({
  default: {
    timeline: () => ({ fromTo: vi.fn(), kill: vi.fn() }),
    fromTo: () => ({ kill: vi.fn() }),
  },
}));
vi.mock("@/lib/painting/motion", () => ({ prefersStill: () => true }));
vi.mock("@/lib/analytics/speed", () => ({ speedStart: vi.fn(), speedEnd: vi.fn() }));
vi.mock("@/components/portal/fonts", () => ({ portalFontVars: "" }));
vi.mock("@/components/learn/quiz-shell/QuizWorld", () => ({ QuizWorld: () => null }));
vi.mock("./LocalPlay", () => ({ LocalPlay: () => null }));
vi.mock("./RunPlay", () => ({
  RunPlay: (p: { view: { id: string }; onExit(): void; onFinished(v: unknown): void }) => (
    <div>
      <p>{`question of ${p.view.id}`}</p>
      <button type="button" onClick={p.onExit}>
        exit
      </button>
      <button type="button" onClick={() => p.onFinished({ ...p.view, reviews: {} })}>
        finish
      </button>
    </div>
  ),
}));
vi.mock("./ChallengePlay", () => ({ ChallengePlay: () => null }));
vi.mock("./ActivityEnd", () => ({ ActivityEnd: () => <p>ending</p> }));
vi.mock("./end-from-run", () => ({ endFromRun: () => ({}) }));

const { PlayLayer } = await import("./PlayLayer");
const { recall, remember } = await import("./resume");
const { afterTheWayBack } = await import("./backCloses");

const daily = { kind: "daily" } as const;
const runId = "8d7f0c1e-0000-4000-8000-000000000001";
const reopenRun = { kind: "run", runId, seed: "s" } as const;
const view = { id: runId, completedAt: null, grading: "instant", current: 0, reviews: {} };
const kept = () => {
  remember("user_a", daily, reopenRun);
  return recall("user_a")!;
};

beforeEach(() => {
  sessionStorage.clear();
  open.mockReset();
  reopen.mockReset();
  begin.mockReset();
});
afterEach(() => {
  cleanup();
  vi.useRealTimers();
});
// The last quiz asks for the page's new numbers once its step is taken back, looking every 30 ms. Ended before that,
// the file took the page away under it: "window is not defined", and a run in which every test passed was called failed.
afterAll(async () => {
  await new Promise<void>((done) => afterTheWayBack(done));
  await new Promise((done) => setTimeout(done, 60));
});

it("reopens the run by its id, straight onto its question, never starting a new one", async () => {
  reopen.mockResolvedValue({ kind: "run", view, seed: "s", chances: 0 });
  render(<PlayLayer request={daily} resume={kept()} onClose={() => {}} />);
  await act(async () => {});
  expect(screen.getByText(`question of ${runId}`)).toBeTruthy();
  expect(open).not.toHaveBeenCalled();
  expect(recall("user_a")?.reopen).toEqual(reopenRun);
});

// Karman never heard of its Start (a lost connection, or Pro ended): the reload showed nothing at all, over a page
// that took no press (blind test, 2027-01-01)
const unheard = {
  kind: "run",
  seed: "s",
  chances: 0,
  offset: 0,
  view: {
    ...view,
    kind: "time-trial",
    grading: "end",
    startedAt: new Date().toISOString(),
    sections: [{ seconds: 1800, total: 3 }],
    trial: { multiplier: 1, bar: 0.8, waiting: true },
  },
};
const trial = { kind: "trial", scope: { kind: "section", section: "Math" } } as const;
const keptTrial = () => {
  remember("user_a", trial, reopenRun);
  return recall("user_a")!;
};

it("a time trial whose Start was not heard of begins when it is reopened", async () => {
  reopen.mockResolvedValue(unheard);
  begin.mockResolvedValue({ ok: true, value: { startedAt: new Date().toISOString() } });
  render(<PlayLayer request={trial} resume={keptTrial()} onClose={() => {}} />);
  await act(async () => {});
  expect(screen.getByText(`question of ${runId}`)).toBeTruthy();
  expect(begin).toHaveBeenCalledExactlyOnceWith({ runId });
});

it("a Start on a dead line is told till it is heard, with how long ago it was pressed", async () => {
  vi.useFakeTimers();
  reopen.mockResolvedValue(unheard);
  begin.mockRejectedValue(new TypeError("Failed to fetch"));
  const shown = render(<PlayLayer request={trial} resume={keptTrial()} onClose={() => {}} />);
  await act(async () => void (await vi.advanceTimersByTimeAsync(0)));
  await act(async () => void (await vi.advanceTimersByTimeAsync(20_000)));
  expect(begin.mock.calls.length).toBeGreaterThan(4);
  begin.mockReset().mockResolvedValue({ ok: true, value: { startedAt: new Date().toISOString() } });
  await act(async () => void window.dispatchEvent(new Event("online")));
  await act(async () => void (await vi.advanceTimersByTimeAsync(20_000)));
  expect(begin).toHaveBeenCalledOnce();
  expect(begin.mock.calls[0][0].ago).toBeGreaterThan(15_000);
  // left: nothing more is told
  shown.unmount();
});

it("one that may not begin any more says so, with a way back", async () => {
  reopen.mockResolvedValue(unheard);
  begin.mockResolvedValue({ ok: false, error: "No questions left.", limit: true });
  render(<PlayLayer request={trial} resume={keptTrial()} onClose={() => {}} />);
  await act(async () => {});
  expect(screen.getByRole("alert").textContent).toContain("No questions left.");
  expect(screen.getByRole("button", { name: "Back" })).toBeTruthy();
  expect(screen.queryByText(`question of ${runId}`)).toBeNull();
});

it("a run that is finished, or not theirs, closes the layer without a word and is let go", async () => {
  reopen.mockResolvedValue({ error: "", gone: true });
  const onClose = vi.fn();
  render(<PlayLayer request={daily} resume={kept()} onClose={onClose} />);
  await act(async () => {});
  expect(onClose).toHaveBeenCalledExactlyOnceWith(false);
  expect(screen.queryByRole("alert")).toBeNull();
  expect(recall("user_a")).toBeNull();
});

it("out of reach even asked twice: back on the portal, never an error screen, kept for the next load", async () => {
  reopen.mockResolvedValue({ error: "", keep: true });
  const onClose = vi.fn();
  const taken = kept();
  // ResumePlay takes the mark before reopening: it is not kept while the reopen runs
  sessionStorage.removeItem("karman-play-open");
  const shown = render(<PlayLayer request={daily} resume={taken} onClose={onClose} />);
  await act(async () => {});
  expect(onClose).toHaveBeenCalledExactlyOnceWith(false);
  expect(screen.queryByRole("alert")).toBeNull();
  expect(open).not.toHaveBeenCalled();
  // the layer leaving does not let it go: the next load reopens the same run
  shown.unmount();
  expect(recall("user_a")?.reopen).toEqual(reopenRun);
});

it("a reopen that throws is treated the same: kept for the next load", async () => {
  reopen.mockRejectedValue(new Error("boom"));
  const onClose = vi.fn();
  const taken = kept();
  sessionStorage.removeItem("karman-play-open");
  render(<PlayLayer request={daily} resume={taken} onClose={onClose} />);
  await act(async () => {});
  expect(onClose).toHaveBeenCalledExactlyOnceWith(false);
  expect(recall("user_a")?.reopen).toEqual(reopenRun);
});

it("a taken mark is written again only once the reopened quiz is on screen", async () => {
  let arrive: (v: unknown) => void = () => {};
  reopen.mockReturnValue(new Promise((r) => (arrive = r)));
  const taken = kept();
  sessionStorage.removeItem("karman-play-open");
  render(<PlayLayer request={daily} resume={taken} onClose={() => {}} />);
  await act(async () => {});
  expect(recall("user_a")).toBeNull();
  await act(async () => arrive({ kind: "run", view, seed: "s", chances: 0, offset: 0 }));
  expect(screen.getByText(`question of ${runId}`)).toBeTruthy();
  expect(recall("user_a")?.reopen).toEqual(reopenRun);
});

it("a run finished meanwhile opens on its ending, once: it is let go there", async () => {
  reopen.mockResolvedValue({
    kind: "run",
    view: { ...view, completedAt: "2026-12-08T18:30:00.000Z" },
    seed: "s",
    chances: 0,
    offset: 0,
  });
  render(<PlayLayer request={daily} resume={kept()} onClose={() => {}} />);
  await act(async () => {});
  expect(screen.getByText("ending")).toBeTruthy();
  expect(recall("user_a")).toBeNull();
});

const start = () => act(async () => screen.getByRole("button", { name: "Start Daily 10" }).click());

it("an activity started here is kept while it is on screen, and let go on Exit", async () => {
  open.mockResolvedValue({ kind: "run", view, seed: "s", chances: 0 });
  render(<PlayLayer request={daily} onClose={() => {}} />);
  await act(async () => {});
  // not kept while it waits under its placard
  expect(recall("user_a")).toBeNull();
  await start();
  expect(recall("user_a")?.reopen).toEqual(reopenRun);
  await act(async () => screen.getByRole("button", { name: "exit" }).click());
  expect(recall("user_a")).toBeNull();
});

it("let go when it reaches its ending", async () => {
  open.mockResolvedValue({ kind: "run", view, seed: "s", chances: 0 });
  render(<PlayLayer request={daily} onClose={() => {}} />);
  await act(async () => {});
  await start();
  await act(async () => screen.getByRole("button", { name: "finish" }).click());
  expect(screen.getByText("ending")).toBeTruthy();
  expect(recall("user_a")).toBeNull();
});

it("let go when the layer leaves the page (a reload never runs this)", async () => {
  open.mockResolvedValue({ kind: "run", view, seed: "s", chances: 0 });
  const shown = render(<PlayLayer request={daily} onClose={() => {}} />);
  await act(async () => {});
  await start();
  expect(recall("user_a")).not.toBeNull();
  shown.unmount();
  expect(recall("user_a")).toBeNull();
});

it("nothing is kept without a signed-in student (the design page)", async () => {
  portal.viewer = undefined;
  open.mockResolvedValue({ kind: "run", view, seed: "s", chances: 0 });
  render(<PlayLayer request={daily} onClose={() => {}} />);
  await act(async () => {});
  expect(sessionStorage.getItem("karman-play-open")).toBeNull();
  portal.viewer = "user_a";
});

it("the browser's Back closes the quiz as Exit does, on the screen it was opened from", async () => {
  const settle = () => new Promise((r) => setTimeout(r, 30));
  // the quiz of the test before is still taking its step away
  await settle();
  window.history.pushState(null, "", "/dashboard/student?page=library");
  open.mockResolvedValue({ kind: "run", view, seed: "s", chances: 0 });
  const onClose = vi.fn();
  render(<PlayLayer request={daily} onClose={onClose} />);
  await act(async () => {});
  await start();
  await act(async () => {
    window.history.back();
    await settle();
  });
  expect(onClose).toHaveBeenCalledExactlyOnceWith(false, undefined, false);
  expect(window.location.search).toBe("?page=library");
  // as on Exit: the next load does not bring it back
  expect(recall("user_a")).toBeNull();
});
