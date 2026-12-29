import { beforeEach, describe, expect, it, vi } from "vitest";
import { catalogQuestion, catalogSkillId } from "../../../tests/fixtures/approved-catalog";
import { PLAN_ENTITLEMENTS, type PlanId } from "@/lib/plans/catalog";

// Level 7 is Pro's (founder, 2026-11-29). A Free student asks the server directly for it.
const mocks = vi.hoisted(() => ({
  within: vi.fn(),
  auth: vi.fn(),
  role: vi.fn(),
  pool: vi.fn(),
  plan: { id: "free" as string },
}));
vi.mock("@/lib/auth/dev-auth", () => ({ safeAuth: mocks.auth }));
vi.mock("@/lib/supabase/queries/admin", () => ({ fetchUserRole: mocks.role }));
vi.mock("@/lib/auth/tutor-access", () => ({ canTutorAccessStudent: vi.fn() }));
vi.mock("@/lib/plans", async () => ({
  ...(await import("@/lib/plans/access")),
  getPlan: vi.fn(async () => ({ entitlements: PLAN_ENTITLEMENTS[mocks.plan.id as PlanId] })),
}));
vi.mock("@/lib/supabase/queries/catalog-question-pool", () => ({
  fetchCatalogQuestionPool: mocks.pool,
}));
vi.mock("@/lib/security/rate-limit", () => ({ withinLimit: mocks.within }));
import { actionCatalogPracticePreview } from "./catalog-actions";

beforeEach(() => {
  vi.clearAllMocks();
  mocks.auth.mockResolvedValue({ userId: "synthetic-student" });
  mocks.role.mockResolvedValue("student");
  mocks.within.mockResolvedValue(true);
  mocks.pool.mockResolvedValue([catalogQuestion()]);
  mocks.plan.id = "free";
});

describe("a student asking for level 7", () => {
  it("gets nothing on Free when asking for level 7 only, and nothing is read", async () => {
    const scope = { skillId: catalogSkillId, minimumDifficulty: 7, maximumDifficulty: 7 };
    expect((await actionCatalogPracticePreview(scope)).questions).toEqual([]);
    expect(mocks.pool).not.toHaveBeenCalled();
  });

  it("reads only the fixed set on Free, capped at level 6, when asking for 1 to 7", async () => {
    await actionCatalogPracticePreview({ skillId: catalogSkillId, maximumDifficulty: 7 });
    expect(mocks.pool).toHaveBeenCalledTimes(1);
    const [scope, lane, options] = mocks.pool.mock.calls[0];
    expect(scope.maximumDifficulty).toBe(6);
    expect(lane).toBe("practice");
    expect(options).toEqual({ practiceSet: true });
  });

  it("never falls back to a skill's level 7 rows when the set is empty", async () => {
    mocks.pool.mockResolvedValue([]);
    expect((await actionCatalogPracticePreview({ skillId: catalogSkillId })).questions).toEqual([]);
    expect(mocks.pool).toHaveBeenCalledTimes(1);
  });

  it.each(["pro", "practice", "school"])("opens level 7 to %s", async (id) => {
    mocks.plan.id = id;
    await actionCatalogPracticePreview({ skillId: catalogSkillId, maximumDifficulty: 7 });
    const [scope, , options] = mocks.pool.mock.calls[0];
    expect(scope.maximumDifficulty).toBe(7);
    expect(options).toEqual({ practiceSet: false });
  });
});

describe("the preview of a skill's questions", () => {
  const pool = Array.from({ length: 25 }, (_, n) =>
    catalogQuestion(`00000000-0000-4000-8000-${String(n).padStart(12, "0")}`)
  );
  const opening = pool.slice(0, 3).map((q) => q.id);
  beforeEach(() => mocks.pool.mockResolvedValue(pool));

  it("is the opening three on a plan with a question limit, and the page is told", async () => {
    const first = await actionCatalogPracticePreview({ skillId: catalogSkillId });
    expect(first).toMatchObject({ total: 25, from: 0, open: 3 });
    expect(first.questions.map((q) => q.id)).toEqual(opening);
    for (const from of [1, 3, 13])
      expect(
        (await actionCatalogPracticePreview({ skillId: catalogSkillId }, from)).questions
      ).toEqual([]);
  });

  it("is the same three on that plan whatever levels are asked", async () => {
    await actionCatalogPracticePreview({
      skillId: catalogSkillId,
      minimumDifficulty: 4,
      maximumDifficulty: 4,
    });
    expect(mocks.pool.mock.calls[0][0]).toMatchObject({
      minimumDifficulty: 1,
      maximumDifficulty: 6,
    });
  });

  it("goes on a page at a time on a plan without a limit", async () => {
    mocks.plan.id = "pro";
    const later = await actionCatalogPracticePreview({ skillId: catalogSkillId }, 3);
    expect(later.questions).toHaveLength(10);
    expect(later).not.toHaveProperty("open");
  });

  it.each(["free", "pro"])("has a limit per minute on %s", async (id) => {
    mocks.plan.id = id;
    mocks.within.mockResolvedValue(false);
    await expect(actionCatalogPracticePreview({ skillId: catalogSkillId })).rejects.toThrow(
      "in a minute"
    );
    expect(mocks.within).toHaveBeenCalledWith("ai", "preview:synthetic-student");
    expect(mocks.pool).not.toHaveBeenCalled();
  });
});
