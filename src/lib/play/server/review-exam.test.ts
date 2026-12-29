import { beforeEach, describe, expect, it, vi } from "vitest";

/**
 * Reviewing a finished full-length exam (founder, 2026-12-24): the student's own misses from it, ten at
 * most, the skill that cost the most points first. Its questions are in no practice pool, so they are read
 * as the exam reads them. Invented ids only.
 */
const m = vi.hoisted(() => ({
  missed: [] as {
    questionId: string;
    catalogSkillId: string;
    sourceId: string;
    at: string;
    exam?: number;
  }[],
  skills: {} as Record<string, string>,
  inserted: null as null | { sequence: string[]; scope: string; form: { title: string } },
  examRead: [] as string[],
  poolRead: [] as string[],
}));
vi.mock("server-only", () => ({}));
vi.mock("@/lib/supabase/server", () => ({ createAdminClient: () => ({}) }));
vi.mock("./missed", () => ({ missedQuestions: async () => m.missed }));
vi.mock("./pool72", () => ({
  pool72: vi.fn(),
  skills72Of: async (qs: { questionId: string }[]) =>
    new Map(qs.map((q) => [q.questionId, { id: m.skills[q.questionId], domain: "d" }])),
}));
vi.mock("@/lib/assembler/bank", () => ({
  loadAdmittedBank: async (_s: string[], _d: number, _p: boolean, only: Map<string, string[]>) => {
    const ids = [...only.values()].flat();
    m.poolRead.push(...ids);
    return {
      items: ids.map((id) => ({ id, family: id, section: "reading" })),
      snapshots: new Map(ids.map((id) => [id, { binding: { questionId: id } }])),
    };
  },
}));
vi.mock("@/lib/exams/questions", () => ({
  loadExamQuestions: async (ids: string[]) => {
    m.examRead.push(...ids);
    return new Map(
      ids.map((id) => [
        id,
        { snapshot: { binding: { questionId: id } }, engine: { id, family: id, section: "math" } },
      ])
    );
  },
}));
vi.mock("@/lib/exams/store", () => ({
  findSitting: async () => ({
    result: { reinforce: [{ skillId: "costly" }, { skillId: "cheap" }] },
  }),
}));
vi.mock("@/lib/assembler/plan-gate", () => ({
  assertQuestionsLeft: async () => ({ maxDifficulty: 6, practiceSet: false, questionsLeft: null }),
  assertNotProOnly: vi.fn(),
}));
vi.mock("@/lib/assembler/run-store", () => ({
  answeredInRuns: async () => new Map(),
  findOpenRun: async () => null,
  insertRun: async (run: NonNullable<typeof m.inserted>) => (
    (m.inserted = run),
    { id: "r", ...run }
  ),
  loadResponses: async () => [],
}));
vi.mock("@/lib/assembler/run-view", async (real) => ({
  ...(await real<typeof import("@/lib/assembler/run-view")>()),
  buildView: (run: unknown) => run,
}));

import { startReview } from "./play-runs";

const miss = (id: string, skill: string, exam?: number) => {
  m.skills[id] = skill;
  return { questionId: id, catalogSkillId: "c", sourceId: id, at: "2026-12-20T10:00:00Z", exam };
};
beforeEach(() => {
  m.missed = [];
  m.skills = {};
  m.inserted = null;
  m.examRead = [];
  m.poolRead = [];
});

describe("reviewing an exam's mistakes", () => {
  it("asks only that exam's misses, the costliest skill first, the unlisted last", async () => {
    m.missed = [
      miss("trial", "unlisted", 7),
      miss("a", "cheap", 7),
      miss("b", "costly", 7),
      miss("other-exam", "costly", 9),
      miss("quiz", "costly"),
    ];
    await startReview("student", { exam: 7 });
    expect(m.inserted?.sequence).toEqual(["b", "a", "trial"]);
    expect(m.inserted?.scope).toBe("review:exam:7");
    expect(m.examRead).toEqual(["b", "a", "trial"]);
    expect(m.poolRead).toEqual([]);
  });

  it("asks ten at most", async () => {
    m.missed = Array.from({ length: 14 }, (_, i) => miss(`q${i}`, "cheap", 7));
    await startReview("student", { exam: 7 });
    expect(m.inserted?.sequence).toHaveLength(10);
  });

  it("says there is nothing left when all of them have been put right", async () => {
    m.missed = [miss("quiz", "costly")];
    await expect(startReview("student", { exam: 7 })).rejects.toThrow("Nothing to review");
  });

  it("the Mistake Log's review mixes both, each read from where it lives", async () => {
    m.missed = [miss("exam", "cheap", 7), miss("quiz", "costly")];
    await startReview("student", {});
    expect([...m.inserted!.sequence].sort()).toEqual(["exam", "quiz"]);
    expect(m.examRead).toEqual(["exam"]);
    expect(m.poolRead).toEqual(["quiz"]);
  });
});
