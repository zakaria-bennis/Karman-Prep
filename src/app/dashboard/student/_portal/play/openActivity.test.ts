import { beforeEach, describe, expect, it, vi } from "vitest";

const actions = vi.hoisted(() => ({
  set: vi.fn(),
  endless: vi.fn(),
  chances: vi.fn(),
  resume: vi.fn(),
  challenge: vi.fn(),
}));
vi.mock("@/app/learn/play-actions", () => ({
  actionStartSkillSet: actions.set,
  actionStartEndless: actions.endless,
  actionStartReview: vi.fn(),
  actionStartTrial: vi.fn(),
  actionChallengeToday: actions.challenge,
}));
vi.mock("@/app/learn/quiz-run-actions", () => ({ actionResumeRun: actions.resume }));
vi.mock("@/lib/portal/review-set-actions", () => ({ actionStartReviewSet: vi.fn() }));
vi.mock("./dailyMix", () => ({ takeDailyMix: vi.fn() }));
vi.mock("./readPlay", () => ({ readPlay: actions.chances }));

const { openActivity, reopenActivity } = await import("./openActivity");
const view = { id: "run-1", completedAt: null, sections: [] };

beforeEach(() => vi.clearAllMocks());

describe("opening an activity", () => {
  it("opens a skill set on its start alone, without waiting on second chances", async () => {
    actions.set.mockResolvedValue({ ok: true, value: { view, seed: "s" } });
    // never answers: the set must open anyway (the layer asks for chances once it is on screen)
    actions.chances.mockReturnValue(new Promise(() => {}));
    await expect(openActivity({ kind: "set", skillId: "k", skill: "K" })).resolves.toEqual({
      kind: "run",
      view,
      seed: "s",
      chances: 0,
    });
    expect(actions.set).toHaveBeenCalledWith({ skillId: "k" });
    expect(actions.chances).not.toHaveBeenCalled();
  });
  it("passes a refused start on as its error", async () => {
    actions.endless.mockResolvedValue({ ok: false, error: "Plan limit", limit: true });
    const scope = { kind: "section", section: "math" } as never;
    await expect(openActivity({ kind: "endless", scope })).resolves.toEqual({
      error: "Plan limit",
      limit: true,
    });
    expect(actions.endless).toHaveBeenCalledWith({ scope });
  });
});

describe("reopening the activity a tab had open before a reload", () => {
  const kept = (over: object) =>
    ({ v: 1, who: "user_a", at: 0, request: { kind: "daily" }, ...over }) as never;
  const daily = kept({ reopen: { kind: "run", runId: "run-1", seed: "s1" } });

  it("asks for the run by its id, with the seed it was played with", async () => {
    actions.resume.mockResolvedValue({ ok: true, value: view });
    await expect(reopenActivity(daily)).resolves.toEqual({
      kind: "run",
      view,
      seed: "s1",
      chances: 0,
    });
    expect(actions.resume).toHaveBeenCalledWith({ runId: "run-1" });
  });
  it("lets a finished run go: the student is not pulled back in", async () => {
    actions.resume.mockResolvedValue({ ok: true, value: { ...view, completedAt: "2026-12-08" } });
    await expect(reopenActivity(daily)).resolves.toMatchObject({ gone: true });
  });
  it("lets a run go that is not this student's, or not there any more", async () => {
    actions.resume.mockResolvedValue({ ok: false, error: "We could not finish that." });
    await expect(reopenActivity(daily)).resolves.toMatchObject({ gone: true });
  });
  it("a failure to reach the server is not a letting go: it throws, to be tried again", async () => {
    actions.resume.mockRejectedValue(new TypeError("Failed to fetch"));
    await expect(reopenActivity(daily)).rejects.toThrow("Failed to fetch");
  });
  it("asks for today's challenge again, and lets it go once both are answered", async () => {
    const challenge = kept({ request: { kind: "challenge" }, reopen: { kind: "challenge" } });
    actions.challenge.mockResolvedValue({ ok: true, value: { open: [], questions: [] } });
    await expect(reopenActivity(challenge)).resolves.toMatchObject({ gone: true });
  });
  it("reopens a strategy quiz under its own key, with its questions", async () => {
    const questions = [{ id: "q" }];
    const strategy = kept({
      request: { kind: "strategy", skillId: "k", skill: "K", questions },
      reopen: { kind: "local", key: "abcd1234" },
    });
    await expect(reopenActivity(strategy)).resolves.toEqual({
      kind: "local",
      questions,
      title: "K",
      key: "abcd1234",
    });
  });
});
