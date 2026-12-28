import { beforeEach, describe, expect, it, vi } from "vitest";
import { catalogQuestion, catalogSkillId } from "../../../tests/fixtures/approved-catalog";
import { PLAN_ENTITLEMENTS, type PlanId } from "@/lib/plans/catalog";

// Level 7 is Pro's (founder, 2026-11-29). A Free student asks the server directly for it.
const mocks = vi.hoisted(() => ({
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
import { actionCatalogPracticePreview } from "./catalog-actions";

beforeEach(() => {
  vi.clearAllMocks();
  mocks.auth.mockResolvedValue({ userId: "synthetic-student" });
  mocks.role.mockResolvedValue("student");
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
