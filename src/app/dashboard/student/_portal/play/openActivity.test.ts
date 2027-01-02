import { beforeEach, describe, expect, it, vi } from "vitest";
import { HOMEWORK_TAKEN_BACK, NOTHING_TO_REVIEW } from "@/lib/play/nothing-to-review";
import { clockOffset } from "@/lib/quiz/server-clock";

const actions = vi.hoisted(() => ({
  post: vi.fn(),
  chances: vi.fn(),
  resume: vi.fn(),
  review: vi.fn(),
  challenge: vi.fn(),
  left: vi.fn(),
  /** What this tab last showed. */
  tab: { answers: {} as Record<string, string>, index: 0 },
}));
vi.mock("./strategyLeft", () => ({ readLeft: actions.left }));
vi.mock("./resume", () => ({
  loadLocal: () => actions.tab,
  saveLocal: (_: string, state: typeof actions.tab) => void (actions.tab = state),
}));
vi.mock("@/app/learn/play-actions", () => ({
  actionStartReview: actions.review,
  actionChallengeToday: actions.challenge,
}));
vi.mock("@/app/learn/remix-actions", () => ({ actionOpenRemix: vi.fn() }));
vi.mock("@/app/learn/quiz-run-actions", () => ({ actionResumeRun: actions.resume }));
vi.mock("@/lib/portal/review-set-actions", () => ({ actionStartReviewSet: vi.fn() }));
vi.mock("./postStart", () => ({ postStart: actions.post }));
vi.mock("./dailyMix", () => ({ takeDailyMix: vi.fn() }));
vi.mock("./readPlay", () => ({ readPlay: actions.chances }));

const { openActivity, reopenActivity, reopenRun } = await import("./openActivity");
const view = { id: "run-1", completedAt: null, sections: [] };

beforeEach(() => vi.clearAllMocks());

describe("opening an activity", () => {
  it("opens a skill set on its start alone, without waiting on second chances", async () => {
    actions.post.mockResolvedValue({ ok: true, value: { view, seed: "s" } });
    // never answers: the set must open anyway (the layer asks for chances once it is on screen)
    actions.chances.mockReturnValue(new Promise(() => {}));
    await expect(openActivity({ kind: "set", skillId: "k", skill: "K" })).resolves.toEqual({
      kind: "run",
      view,
      seed: "s",
      chances: 0,
      offset: 0,
    });
    expect(actions.post).toHaveBeenCalledWith({ kind: "set", skillId: "k" });
    expect(actions.chances).not.toHaveBeenCalled();
  });
  it("opens a tutor's mistake set by its homework, and has nothing to try again once it was taken back", async () => {
    const homeworkId = "11111111-1111-4111-8111-111111111111";
    actions.post.mockResolvedValue({ ok: false, error: HOMEWORK_TAKEN_BACK });
    await expect(openActivity({ kind: "review", homeworkId })).resolves.toMatchObject({
      error: HOMEWORK_TAKEN_BACK,
      done: true,
    });
    expect(actions.post).toHaveBeenCalledWith({ kind: "review", homeworkId });
  });
  it("passes a refused start on as its error", async () => {
    actions.post.mockResolvedValue({ ok: false, error: "Plan limit", limit: true });
    const scope = { kind: "section", section: "math" } as never;
    await expect(openActivity({ kind: "endless", scope })).resolves.toEqual({
      error: "Plan limit",
      limit: true,
    });
    expect(actions.post).toHaveBeenCalledWith({ kind: "endless", scope });
  });
});

describe("a review with every mistake put right since", () => {
  it("is the end of the matter, with nothing to try again", async () => {
    actions.post.mockResolvedValue({ ok: false, error: NOTHING_TO_REVIEW });
    await expect(openActivity({ kind: "review", skillId: "k" })).resolves.toEqual({
      error: NOTHING_TO_REVIEW,
      limit: undefined,
      done: true,
    });
    actions.post.mockResolvedValue({ ok: false, error: "We could not finish that." });
    await expect(openActivity({ kind: "review", skillId: "k" })).resolves.not.toHaveProperty(
      "done"
    );
  });
});

describe("a review of chosen mistakes", () => {
  it("is asked for as an action: the route cannot name them", async () => {
    actions.review.mockResolvedValue({ ok: true, value: { view, seed: "s" } });
    await openActivity({ kind: "review", questionIds: ["q"] });
    expect(actions.review).toHaveBeenCalledWith({ questionIds: ["q"] });
    expect(actions.post).not.toHaveBeenCalled();
  });
});

describe("the server's clock", () => {
  it("is measured once against the device's: how far ahead the server is", () => {
    const now = Date.parse("2026-12-08T18:30:00.000Z");
    // the device runs two minutes fast: the server is 120 s behind it
    expect(clockOffset({ serverNow: "2026-12-08T18:28:00.000Z" }, now)).toBe(-120_000);
    expect(clockOffset({ serverNow: "2026-12-08T18:30:05.000Z" }, now)).toBe(5_000);
    // nothing sent (an older server), or nothing readable: the device's own clock
    expect(clockOffset({}, now)).toBe(0);
    expect(clockOffset({ serverNow: "soon" }, now)).toBe(0);
  });
});

describe("reopening the activity a tab had open before a reload", () => {
  const kept = (over: object) =>
    ({
      v: 2,
      who: "user_a",
      at: 0,
      day: "2026-12-08",
      request: { kind: "daily" },
      ...over,
    }) as never;
  const daily = kept({ reopen: { kind: "run", runId: "run-1", seed: "s1" } });

  it("asks for the run by its id, with the seed it was played with", async () => {
    actions.resume.mockResolvedValue({ ok: true, value: view });
    await expect(reopenActivity(daily)).resolves.toEqual({
      kind: "run",
      view,
      seed: "s1",
      chances: 0,
      offset: 0,
    });
    expect(actions.resume).toHaveBeenCalledWith({ runId: "run-1" });
  });
  it("a run finished meanwhile (the last answer saved, the ending never shown) opens on its ending", async () => {
    const done = { ...view, completedAt: "2026-12-08T18:30:00.000Z" };
    actions.resume.mockResolvedValue({ ok: true, value: done });
    await expect(reopenActivity(daily)).resolves.toMatchObject({ kind: "run", view: done });
  });
  it("lets a run go that is not this student's, or not there any more", async () => {
    actions.resume.mockResolvedValue({ ok: false, error: "We could not finish that.", gone: true });
    await expect(reopenActivity(daily)).resolves.toMatchObject({ gone: true });
    expect(actions.resume).toHaveBeenCalledOnce();
  });
  it("any other refusal (a database hiccup) is asked once more, then kept for the next load", async () => {
    actions.resume.mockResolvedValue({ ok: false, error: "We could not finish that." });
    await expect(reopenActivity(daily)).resolves.toEqual({ error: "", keep: true });
    expect(actions.resume).toHaveBeenCalledTimes(2);
  });
  it("one hiccup, then the run: the second ask opens it", async () => {
    actions.resume
      .mockResolvedValueOnce({ ok: false, error: "We could not finish that." })
      .mockResolvedValueOnce({ ok: true, value: view });
    await expect(reopenActivity(daily)).resolves.toMatchObject({ kind: "run", view });
  });
  it("no connection: asked once more, then kept, never thrown", async () => {
    actions.resume.mockRejectedValue(new TypeError("Failed to fetch"));
    await expect(reopenActivity(daily)).resolves.toEqual({ error: "", keep: true });
    expect(actions.resume).toHaveBeenCalledTimes(2);
  });
  it("asks for today's challenge again, and lets it go once both are answered", async () => {
    const challenge = kept({ request: { kind: "challenge" }, reopen: { kind: "challenge" } });
    actions.challenge.mockResolvedValue({ ok: true, value: { open: [], questions: [] } });
    await expect(reopenActivity(challenge)).resolves.toMatchObject({ gone: true });
  });
  it("a challenge not ready, or out of reach, is kept for the next load", async () => {
    const challenge = kept({ request: { kind: "challenge" }, reopen: { kind: "challenge" } });
    actions.challenge.mockResolvedValue({ ok: false, error: "We could not finish that." });
    await expect(reopenActivity(challenge)).resolves.toEqual({ error: "", keep: true });
    expect(actions.challenge).toHaveBeenCalledTimes(2);
  });
  describe("a strategy quiz", () => {
    const questions = [{ id: "q" }];
    const strategy = kept({
      request: { kind: "strategy", skillId: "k", skill: "K", questions },
      reopen: { kind: "local", key: "abcd1234" },
    });
    const opened = { kind: "local", questions, title: "K", key: "abcd1234" };
    it("reopens under its own key, with its questions", async () => {
      actions.tab = { answers: {}, index: 0 };
      actions.left.mockResolvedValue(null);
      await expect(reopenActivity(strategy)).resolves.toEqual({ ...opened, left: null });
    });
    it("gone on with on another device, it opens where it is now, not where this tab left it", async () => {
      actions.tab = { answers: { q: "A" }, index: 0 };
      const left = { answers: ["A", "B"], index: 1 };
      actions.left.mockResolvedValue(left);
      await expect(reopenActivity(strategy)).resolves.toEqual({ ...opened, left });
      expect(actions.tab.answers).toEqual({});
    });
    it("finished on another device, it does not come back", async () => {
      actions.tab = { answers: { q: "A" }, index: 0 };
      actions.left.mockResolvedValue(null);
      await expect(reopenActivity(strategy)).resolves.toMatchObject({ gone: true });
    });
  });
});

describe("Try again on a run that failed on screen", () => {
  const request = { kind: "trial", scope: { kind: "section", section: "Math" } } as const;
  const startedAt = "2026-12-27T10:00:00.000Z";
  const played = {
    kind: "run",
    view: { ...view, startedAt, trial: { multiplier: 1, bar: 0.7 } },
    seed: "mine",
    chances: 0,
    offset: 0,
  } as never;

  it("goes back to the same round, finished or not", async () => {
    const saved = { ...view, startedAt, trial: { multiplier: 1, bar: 0.7 } };
    actions.resume.mockResolvedValue({ ok: true, value: saved });
    const again = await reopenRun(played, request);
    expect(actions.resume).toHaveBeenCalledWith({ runId: "run-1" });
    expect(again).toMatchObject({ kind: "run", view: saved, seed: "mine" });
  });

  it("gives no new time to a round the server never heard begin", async () => {
    const waiting = {
      ...view,
      startedAt: "2026-12-27T09:59:00.000Z",
      trial: { multiplier: 1, bar: 0.7, waiting: true },
    };
    actions.resume.mockResolvedValue({ ok: true, value: waiting });
    const again = await reopenRun(played, request);
    if (!("view" in again)) throw new Error("not opened");
    expect(again.view.startedAt).toBe(startedAt);
    expect(again.view.trial).toEqual({ multiplier: 1, bar: 0.7 });
  });

  it("passes a failure on, to be tried again", async () => {
    actions.resume.mockResolvedValue({ ok: false, error: "We could not finish that." });
    expect(await reopenRun(played, request)).toMatchObject({
      error: "We could not finish that.",
    });
  });
});
