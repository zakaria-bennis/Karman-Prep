import { describe, expect, it, vi } from "vitest";
import { PLAN_ENTITLEMENTS, type PlanId } from "@/lib/plans/catalog";
import { assertNotProOnly, quizAccessFor } from "./plan-gate";
import { HARDEST_MESSAGE, PlanLimitError } from "./plan-limit";

vi.mock("@/lib/supabase/server", () => ({
  createAdminClient: () => {
    throw new Error("pure tests only");
  },
}));

const plan = (id: PlanId) => ({ entitlements: PLAN_ENTITLEMENTS[id] });
const used = (questionsAnswered: number) => ({ questionsAnswered });

describe("quiz access comes from src/lib/plans", () => {
  it("opens the core pool to Free, Practice and school seats, and every question to Pro plans", () => {
    for (const id of ["free", "practice", "school"] as const)
      expect(quizAccessFor(plan(id), used(0)).maxDifficulty).toBe(6);
    for (const id of ["pro", "cohort", "private-10", "private-20", "tutor-affiliate"] as const)
      expect(quizAccessFor(plan(id)).maxDifficulty).toBe(7);
  });

  it("counts down Free's 50 questions and stops at zero", () => {
    expect(quizAccessFor(plan("free"), used(0)).questionsLeft).toBe(50);
    expect(quizAccessFor(plan("free"), used(47)).questionsLeft).toBe(3);
    expect(quizAccessFor(plan("free"), used(140)).questionsLeft).toBe(0);
  });

  it("a count that could not be read is unknown, never 50 left", () => {
    expect(quizAccessFor(plan("free")).questionsLeft).toBeNull();
  });

  it("gives paid plans no question limit", () => {
    expect(quizAccessFor(plan("practice")).questionsLeft).toBeNull();
    expect(quizAccessFor(plan("pro")).questionsLeft).toBeNull();
  });

  it("reads only the Practice set on Free, Practice and school seats", () => {
    for (const id of ["free", "practice", "school"] as const)
      expect(quizAccessFor(plan(id), used(0)).practiceSet).toBe(true);
    expect(quizAccessFor(plan("pro")).practiceSet).toBe(false);
  });
});

describe("an empty set on a core plan", () => {
  it("shows the Pro lock when Pro's pool has questions there", async () => {
    const proHas = vi.fn(async () => true);
    await expect(assertNotProOnly({ practiceSet: true }, proHas)).rejects.toThrow(PlanLimitError);
    await expect(assertNotProOnly({ practiceSet: true }, proHas)).rejects.toThrow(HARDEST_MESSAGE);
  });

  it("says nothing of Pro when Pro has nothing there either, or the read fails", async () => {
    await expect(assertNotProOnly({ practiceSet: true }, async () => false)).resolves.toBe(
      undefined
    );
    await expect(
      assertNotProOnly({ practiceSet: true }, async () => {
        throw new Error("down");
      })
    ).resolves.toBe(undefined);
  });

  it("never asks on a Pro-level plan", async () => {
    const proHas = vi.fn(async () => true);
    await assertNotProOnly({ practiceSet: false }, proHas);
    expect(proHas).not.toHaveBeenCalled();
  });
});

describe("a plan that cannot be read (reliability sweep, 2026-12-09)", () => {
  it("is an error to try again, never Free's 100-question wall", async () => {
    vi.resetModules();
    vi.doMock("@/lib/plans", async (actual) => ({
      ...(await actual<typeof import("@/lib/plans")>()),
      getPlan: async () => {
        throw new Error("connection reset");
      },
      getUsage: async () => ({ questionsAnswered: 500 }),
    }));
    const gate = await import("./plan-gate");
    const failed = gate.assertQuestionsLeft("user_pro");
    await expect(failed).rejects.toThrow("Plan could not be read");
    await expect(failed).rejects.not.toBeInstanceOf(PlanLimitError);
    vi.doUnmock("@/lib/plans");
  });
});
