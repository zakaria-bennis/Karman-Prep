import { beforeEach, describe, expect, it, vi } from "vitest";

/**
 * A plan that cannot be read is an error to try again (plan-gate.ts loadQuizAccess), never Free's
 * wall. Its message is for the logs: a student starting or answering in the portal sees the usual
 * "try again" words, never "Plan could not be read", and never the upgrade sheet.
 */
const PLAN_READ = "Plan could not be read";
const fail = vi.hoisted(() => ({ with: new Error("Plan could not be read") }));

vi.mock("server-only", () => ({}));
vi.mock("@/lib/supabase/server", () => ({ createAdminClient: () => ({}) }));
vi.mock("@/lib/auth/dev-auth", () => ({ safeAuth: async () => ({ userId: "user_pro" }) }));
vi.mock("@/lib/supabase/queries/admin", () => ({ fetchUserRole: async () => "student" }));
vi.mock("@/lib/assembler/pace-guard", async (real) => ({
  ...(await real<typeof import("@/lib/assembler/pace-guard")>()),
  assertStartPace: async () => undefined,
  assertAnswerPace: async () => undefined,
}));
// the start and the answer both meet the plan read first
vi.mock("@/lib/play/server/play-runs", async (real) => ({
  ...(await real<typeof import("@/lib/play/server/play-runs")>()),
  startSkillSet: async () => {
    throw fail.with;
  },
}));
vi.mock("@/lib/assembler/runs", async (real) => ({
  ...(await real<typeof import("@/lib/assembler/runs")>()),
  answerQuestion: async () => {
    throw fail.with;
  },
}));

import { actionStartSkillSet } from "./play-actions";
import { actionAnswerRunQuestion } from "./quiz-run-actions";

beforeEach(() => {
  fail.with = new Error(PLAN_READ);
});

describe("a plan that cannot be read, as the student sees it", () => {
  it("starting a skill set: the usual try-again words, not the upgrade sheet", async () => {
    const r = await actionStartSkillSet({ skillId: "m-linear-functions" });
    expect(r.ok).toBe(false);
    if (r.ok) return;
    expect(r.error).not.toContain(PLAN_READ);
    expect(r.error).toBe("We could not finish that. Your saved answers are safe. Try again.");
    expect("limit" in r && r.limit).toBeFalsy();
  });

  it("answering in a run: the same words", async () => {
    const r = await actionAnswerRunQuestion({
      runId: "11111111-1111-4111-8111-111111111111",
      questionId: "22222222-2222-4222-8222-222222222222",
      answer: "A",
      seconds: 10,
    } as never);
    expect(r.ok).toBe(false);
    if (r.ok) return;
    expect(r.error).not.toContain(PLAN_READ);
    expect("limit" in r && r.limit).toBeFalsy();
  });
});
