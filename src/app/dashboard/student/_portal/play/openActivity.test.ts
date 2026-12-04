import { beforeEach, describe, expect, it, vi } from "vitest";

const actions = vi.hoisted(() => ({
  set: vi.fn(),
  endless: vi.fn(),
  chances: vi.fn(),
}));
vi.mock("@/app/learn/play-actions", () => ({
  actionStartSkillSet: actions.set,
  actionStartEndless: actions.endless,
  actionStartReview: vi.fn(),
  actionStartTrial: vi.fn(),
  actionChallengeToday: vi.fn(),
}));
vi.mock("@/lib/portal/review-set-actions", () => ({ actionStartReviewSet: vi.fn() }));
vi.mock("./dailyMix", () => ({ takeDailyMix: vi.fn() }));
vi.mock("./readPlay", () => ({ readPlay: actions.chances }));

const { openActivity } = await import("./openActivity");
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
