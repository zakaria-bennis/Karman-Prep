import { beforeEach, describe, expect, it, vi } from "vitest";
import { catalogQuestion, catalogSkillId } from "../../../tests/fixtures/approved-catalog";
import { PLAN_ENTITLEMENTS, type PlanId } from "@/lib/plans/catalog";

// Level 7 is Pro's (founder, 2026-11-29). A Practice student asks the server directly for it.
const mocks = vi.hoisted(() => ({
  auth: vi.fn(),
  role: vi.fn(),
  pool: vi.fn(),
  plan: { id: "practice" as string },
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
import { actionCatalogPracticePool } from "./catalog-actions";

beforeEach(() => {
  vi.clearAllMocks();
  mocks.auth.mockResolvedValue({ userId: "synthetic-student" });
  mocks.role.mockResolvedValue("student");
  mocks.pool.mockResolvedValue([catalogQuestion()]);
  mocks.plan.id = "practice";
});

describe("a Practice student asking for level 7", () => {
  it("gets nothing when asking for level 7 only, and nothing is read", async () => {
    for (const id of ["practice", "school", "free"]) {
      mocks.plan.id = id;
      const scope = { skillId: catalogSkillId, minimumDifficulty: 7, maximumDifficulty: 7 };
      expect(await actionCatalogPracticePool(scope)).toEqual([]);
    }
    expect(mocks.pool).not.toHaveBeenCalled();
  });

  it("reads only the Practice set, capped at level 6, when asking for 1 to 7", async () => {
    await actionCatalogPracticePool({ skillId: catalogSkillId, maximumDifficulty: 7 });
    expect(mocks.pool).toHaveBeenCalledTimes(1);
    const [scope, lane, options] = mocks.pool.mock.calls[0];
    expect(scope.maximumDifficulty).toBe(6);
    expect(lane).toBe("practice");
    expect(options).toEqual({ practiceSet: true });
  });

  it("never falls back to a skill's level 7 rows when the set is empty", async () => {
    mocks.pool.mockResolvedValue([]);
    expect(await actionCatalogPracticePool({ skillId: catalogSkillId })).toEqual([]);
    expect(mocks.pool).toHaveBeenCalledTimes(1);
  });

  it("opens level 7 to Pro", async () => {
    mocks.plan.id = "pro";
    await actionCatalogPracticePool({ skillId: catalogSkillId, maximumDifficulty: 7 });
    const [scope, , options] = mocks.pool.mock.calls[0];
    expect(scope.maximumDifficulty).toBe(7);
    expect(options).toEqual({ practiceSet: false });
  });
});
