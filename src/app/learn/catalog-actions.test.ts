import { beforeEach, describe, expect, it, vi } from "vitest";
import { catalogQuestion, catalogSkillId } from "../../../tests/fixtures/approved-catalog";
const mocks = vi.hoisted(() => ({ auth: vi.fn(), role: vi.fn(), access: vi.fn(), pool: vi.fn() }));
vi.mock("@/lib/auth/dev-auth", () => ({ safeAuth: mocks.auth }));
vi.mock("@/lib/supabase/queries/admin", () => ({ fetchUserRole: mocks.role }));
vi.mock("@/lib/auth/tutor-access", () => ({ canTutorAccessStudent: mocks.access }));
// The plan lookup reads the database; these tests are about payload shape, so act as Pro.
vi.mock("@/lib/plans", () => ({
  getPlan: vi.fn(async () => ({ entitlements: { pool: "mastery", questionLimit: null } })),
  difficultyRangeFor: () => ({ minimumDifficulty: 1, maximumDifficulty: 7 }),
  usesPracticeSet: () => false,
}));
vi.mock("@/lib/supabase/queries/catalog-question-pool", () => ({
  fetchCatalogQuestionPool: mocks.pool,
}));
import { actionCatalogPracticePreview, actionCatalogAssignmentPool } from "./catalog-actions";
beforeEach(() => {
  vi.clearAllMocks();
  mocks.auth.mockResolvedValue({ userId: "synthetic-student" });
  mocks.role.mockResolvedValue("student");
  mocks.access.mockResolvedValue(false);
  mocks.pool.mockResolvedValue([catalogQuestion()]);
});
describe("canonical practice and assignment pool boundaries", () => {
  it("exposes answer-free student question payloads and an honest empty pool", async () => {
    const { questions } = await actionCatalogPracticePreview({ skillId: catalogSkillId });
    expect(questions[0].question_text).toBe("What is x if x + 2 = 5?");
    expect(questions[0]).not.toHaveProperty("correct_answer");
    expect(questions[0]).not.toHaveProperty("explanation_text");
    expect(questions[0]).not.toHaveProperty("reviewed_numeric_answers");
    expect(questions[0]).not.toHaveProperty("raw_model_response");
    mocks.pool.mockResolvedValue([]);
    expect((await actionCatalogPracticePreview({ skillId: catalogSkillId })).questions).toEqual([]);
  });
  it("previews the first few questions and the count, then a page from any position", async () => {
    const pool = Array.from({ length: 25 }, (_, n) =>
      catalogQuestion(`00000000-0000-4000-8000-${String(n).padStart(12, "0")}`)
    );
    mocks.pool.mockResolvedValue(pool);
    const first = await actionCatalogPracticePreview({ skillId: catalogSkillId });
    expect(first.total).toBe(25);
    expect(first.from).toBe(0);
    expect(first.questions.map((q) => q.id)).toEqual(pool.slice(0, 3).map((q) => q.id));
    expect(first.questions[0]).not.toHaveProperty("correct_answer");
    const later = await actionCatalogPracticePreview({ skillId: catalogSkillId }, 20);
    expect(later).toMatchObject({ total: 25, from: 20 });
    expect(later.questions.map((q) => q.id)).toEqual(pool.slice(20).map((q) => q.id));
    await expect(actionCatalogPracticePreview({ skillId: catalogSkillId }, -1)).rejects.toThrow();
    mocks.role.mockResolvedValue("parent");
    await expect(actionCatalogPracticePreview({ skillId: catalogSkillId })).rejects.toThrow(
      /Student access/
    );
  });
  it("denies parent/tutor/signed-out practice calls before reading questions", async () => {
    for (const role of ["parent", "tutor", null]) {
      mocks.role.mockResolvedValue(role);
      await expect(actionCatalogPracticePreview({ skillId: catalogSkillId })).rejects.toThrow(
        /Student access/
      );
    }
    mocks.auth.mockResolvedValue({ userId: null });
    await expect(actionCatalogPracticePreview({ skillId: catalogSkillId })).rejects.toThrow(
      /Student access/
    );
    expect(mocks.pool).not.toHaveBeenCalled();
  });
  it("requires current tutor relationship for assignment preview and cannot send or create work", async () => {
    const input = { studentId: "synthetic-linked-student", scope: { skillId: catalogSkillId } };
    await expect(actionCatalogAssignmentPool(input)).rejects.toThrow(/Assigned tutor access/);
    expect(mocks.pool).not.toHaveBeenCalled();
    mocks.auth.mockResolvedValue({ userId: "synthetic-tutor" });
    mocks.access.mockResolvedValue(true);
    const result = await actionCatalogAssignmentPool(input);
    expect(mocks.access).toHaveBeenLastCalledWith("synthetic-tutor", "synthetic-linked-student");
    expect(result[0]).not.toHaveProperty("correct_answer");
    mocks.access.mockResolvedValue(false);
    await expect(actionCatalogAssignmentPool(input)).rejects.toThrow(/Assigned tutor access/);
    expect(mocks.pool).toHaveBeenCalledTimes(1);
  });
});
