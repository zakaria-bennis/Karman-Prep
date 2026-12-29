import { beforeEach, describe, expect, it, vi } from "vitest";

/**
 * Which review does "Mistakes to fix" on Today (founder, 2026-12-28): the whole one, up to ten, never a few
 * picked mistakes. And a missed Challenge question is reviewed on every plan. Invented ids only.
 */
type Run = {
  id: string;
  scope: string;
  sequence: string[];
  startedAt: string;
  form: { grading: string };
};
const m = vi.hoisted(() => ({
  missed: [] as Record<string, unknown>[],
  inserted: null as null | { sequence: string[]; scope: string; form: { grading: string } },
  open: null as unknown,
  answers: [] as unknown[],
  /** Answers kept of a set not handed in. */
  kept: false,
  byLevel: [] as [string, number][],
}));
const bank = vi.hoisted(() => (ids: string[]) => ({
  items: ids.map((id) => ({ id, family: id, section: "math" })),
  snapshots: new Map(ids.map((id) => [id, { binding: { questionId: id } }])),
}));
vi.mock("server-only", () => ({}));
vi.mock("@/lib/supabase/server", () => ({ createAdminClient: () => ({}) }));
vi.mock("./missed", () => ({ missedQuestions: async () => m.missed }));
vi.mock("./pool72", () => ({ pool72: vi.fn(), skills72Of: async () => new Map() }));
vi.mock("@/lib/assembler/bank", () => ({
  loadAdmittedBank: async (_s: string[], max: number, _p: boolean, only: Map<string, string[]>) => {
    const ids = [...only.values()].flat();
    m.byLevel.push(...ids.map((id): [string, number] => [id, max]));
    return bank(ids);
  },
  loadAdmittedByIds: async (ids: string[], max: number) => {
    m.byLevel.push(...ids.map((id): [string, number] => [id, max]));
    return bank(ids);
  },
}));
vi.mock("./mistake-homework", () => ({ heldByOtherSets: async () => new Set() }));
vi.mock("@/lib/exams/questions", () => ({ loadExamQuestions: async () => new Map() }));
vi.mock("@/lib/exams/store", () => ({ findSitting: async () => null }));
vi.mock("@/lib/assembler/plan-gate", () => ({
  assertQuestionsLeft: async () => ({ maxDifficulty: 6, practiceSet: true, questionsLeft: 20 }),
  assertNotProOnly: vi.fn(),
}));
vi.mock("@/lib/assembler/run-store", () => ({
  answeredInRuns: async () => new Map(),
  findOpenRun: async (_s: string, _k: string, scopes: string[], grading?: string) => {
    const open = m.open as Run | null;
    return open && scopes.includes(open.scope) && (!grading || open.form.grading === grading)
      ? open
      : null;
  },
  insertRun: async (run: NonNullable<typeof m.inserted>) => (
    (m.inserted = run),
    { id: "new", ...run }
  ),
  loadResponses: async () => m.answers,
}));
vi.mock("@/lib/assembler/run-picks", () => ({
  answersKept: async () => m.kept,
  openView: async (run: unknown) => run,
}));
vi.mock("@/lib/assembler/run-view", async (real) => ({
  ...(await real<typeof import("@/lib/assembler/run-view")>()),
  buildView: (run: unknown) => run,
}));

import { startReview } from "./play-runs";

const misses = (n: number, over = {}) =>
  Array.from({ length: n }, (_, i) => ({
    questionId: `q${i}`,
    catalogSkillId: "c",
    sourceId: `q${i}`,
    at: "2026-12-20T10:00:00Z",
    tag: null,
    ...over,
  }));
const opened = (sequence: string[], scope = "review:log", grading = "end"): Run => ({
  form: { grading },
  id: "open",
  scope,
  sequence,
  startedAt: new Date().toISOString(),
});
beforeEach(() => {
  m.missed = misses(7);
  m.inserted = null;
  m.open = null;
  m.answers = [];
  m.kept = false;
  m.byLevel = [];
});

describe("the whole review", () => {
  it("is every mistake left, from Today or from the Mistake Log's button", async () => {
    await startReview("student", {});
    expect(m.inserted).toMatchObject({ scope: "review:log" });
    expect(m.inserted?.sequence).toHaveLength(7);
    await startReview("student", { questionIds: misses(7).map((q) => q.questionId) });
    expect(m.inserted?.scope).toBe("review:log");
  });

  it("is ten when there are more", async () => {
    m.missed = misses(14);
    await startReview("student", { questionIds: misses(10).map((q) => q.questionId) });
    expect(m.inserted?.scope).toBe("review:log");
    expect(m.inserted?.sequence).toHaveLength(10);
  });

  it("is not a few picked of them, which are kept under a name of their own", async () => {
    await startReview("student", { questionIds: ["q3"] });
    expect(m.inserted).toMatchObject({ scope: "review:part", sequence: ["q3"] });
  });

  it("left half way, goes on; a few picked and left never take its place", async () => {
    m.answers = [{}];
    m.open = opened(["q0", "q1", "q2"]);
    expect(await startReview("student", {})).toMatchObject({ id: "open" });
    m.open = opened(["q3"], "review:part");
    expect(await startReview("student", {})).toMatchObject({ id: "new" });
    expect(m.inserted?.sequence).toHaveLength(7);
  });

  it("made ready before newer mistakes, is made again with them; else it is the one opened", async () => {
    m.open = opened(["q0"]);
    expect(await startReview("student", {})).toMatchObject({ id: "new" });
    m.open = opened(misses(7).map((q) => q.questionId));
    expect(await startReview("student", {})).toMatchObject({ id: "open" });
    // as many, but one of them was fixed since and a newer mistake is not in it
    m.open = opened(["fixed", ...misses(6).map((q) => q.questionId)]);
    expect(await startReview("student", {})).toMatchObject({ id: "new" });
    expect(m.inserted?.sequence).toContain("q6");
    // ten is all a review holds
    m.missed = misses(12);
    m.open = opened(
      misses(12)
        .slice(2)
        .map((q) => q.questionId)
    );
    expect(await startReview("student", {})).toMatchObject({ id: "open" });
  });

  it("made ready and then fixed from the Mistake Log, never comes back in place of newer mistakes", async () => {
    m.open = opened(Array.from({ length: 10 }, (_, i) => `fixed${i}`));
    m.missed = misses(3);
    expect(await startReview("student", {})).toMatchObject({ id: "new" });
    expect([...m.inserted!.sequence].sort()).toEqual(["q0", "q1", "q2"]);
    m.missed = [];
    await expect(startReview("student", {})).rejects.toThrow("Nothing to review");
  });
});

it("asks a missed Challenge question at its own level on every plan, and nothing else above the plan's", async () => {
  m.missed = [...misses(1), ...misses(1, { questionId: "hard", challenge: true })];
  await startReview("student", {});
  expect([...m.inserted!.sequence].sort()).toEqual(["hard", "q0"]);
  expect(Object.fromEntries(m.byLevel)).toEqual({ q0: 6, hard: 7 });
});

describe("a mistake set (founder, 2026-12-28)", () => {
  it("is graded at its end; picked mistakes are graded as they go", async () => {
    await startReview("student", {});
    expect(m.inserted?.form.grading).toBe("end");
    await startReview("student", { questionIds: ["q1"] });
    expect(m.inserted?.form.grading).toBe("instant");
  });

  it("leaves out what was missed today while ten older ones are left, though they are newest", async () => {
    const today = misses(6, { at: new Date().toISOString() }).map((q, i) => ({
      ...q,
      questionId: `today${i}`,
    }));
    m.missed = [...today, ...misses(16)];
    await startReview("student", {});
    expect(m.inserted?.sequence).toHaveLength(10);
    expect(m.inserted?.sequence.join()).not.toContain("today");
  });

  it("left half way with answers kept, is the one that opens, whatever was missed since", async () => {
    m.kept = true;
    m.open = opened(["gone"]);
    expect(await startReview("student", {})).toMatchObject({ id: "open" });
  });

  it("never goes on with a review that says right or wrong as it goes, begun or not", async () => {
    m.open = opened(
      misses(7).map((q) => q.questionId),
      "review:log",
      "instant"
    );
    expect(await startReview("student", {})).toMatchObject({ id: "new" });
    m.answers = [{}];
    expect(await startReview("student", {})).toMatchObject({ id: "new" });
  });
});
