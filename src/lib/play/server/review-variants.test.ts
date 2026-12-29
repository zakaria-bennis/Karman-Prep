import { beforeEach, describe, expect, it, vi } from "vitest";

/**
 * 372 HIGH 1: reviewing mistakes looks up the student's own misses. The load must never drop one by
 * the variant rule (a miss would vanish, or "Nothing to review"); the rule runs among the picks, so a
 * miss and a variant of it are still never in one set. Invented rows only.
 */
const m = vi.hoisted(() => ({
  pool: [] as Record<string, unknown>[],
  misses: [] as Record<string, unknown>[],
  inserted: null as null | { sequence: string[] },
}));

vi.mock("server-only", () => ({}));
vi.mock("@/lib/supabase/server", () => ({
  createAdminClient: () => {
    const reads = (table: string) => {
      const q = {
        select: () => q,
        eq: () => q,
        not: () => q,
        in: () => q,
        order: () => q,
        limit: () => q,
        // the misses are read a page at a time (read-all.ts): one short page holds them all
        range: () =>
          Promise.resolve({ data: table === "quiz_run_responses" ? m.misses : [], error: null }),
        then: (done: (v: unknown) => unknown) => Promise.resolve(done({ data: m.misses })),
      };
      return q;
    };
    return { from: reads };
  },
}));
vi.mock("@/lib/supabase/queries/catalog-question-pool", () => ({
  withPracticeSources: async <T>(rows: T[]) => rows,
  fetchCatalogQuestionPool: async (input: { skillId: string }) =>
    m.pool.filter((r) => r.skill === input.skillId),
  fetchCatalogQuestionPoolWithEvidence: async (input: { skillId: string }) => ({
    questions: m.pool.filter((r) => r.skill === input.skillId),
    evidence: new Map(),
  }),
  // the questions asked for, under each skill (a review looks up the student's own misses)
  fetchCatalogQuestionPoolsByIds: async (
    skillIds: string[],
    _difficulty: unknown,
    only: ReadonlyMap<string, readonly string[]>
  ) =>
    new Map(
      skillIds.map((skillId) => [
        skillId,
        {
          questions: m.pool.filter(
            (r) => r.skill === skillId && (only.get(skillId) ?? []).includes(r.id as string)
          ),
          evidence: new Map(),
        },
      ])
    ),
}));
vi.mock("@/lib/catalog-practice/supabase-store", () => ({
  loadCatalogQuestionEvidence: async () => new Map(),
}));
vi.mock("@/lib/catalog-practice/session", () => ({
  admitCatalogPool: (_skill: string, pool: Record<string, unknown>[]) =>
    pool.map((r) => ({
      binding: { questionId: r.id },
      student: { difficulty_level: r.difficulty_level },
    })),
}));
vi.mock("@/lib/assembler/plan-gate", () => ({
  assertQuestionsLeft: async () => ({ maxDifficulty: 7, practiceSet: false, questionsLeft: null }),
  assertNotProOnly: vi.fn(),
}));
vi.mock("@/lib/assembler/run-store", () => ({
  answeredInRuns: async () => new Map(),
  findOpenRun: async () => null,
  getOwnedRun: vi.fn(),
  insertRun: async (run: { sequence: string[] }) => ((m.inserted = run), { id: "run-1", ...run }),
  loadResponses: async () => [],
  updateRun: vi.fn(),
  dailyTenDays: vi.fn(),
}));
vi.mock("@/lib/assembler/run-view", async (real) => ({
  ...(await real<typeof import("@/lib/assembler/run-view")>()),
  buildView: (run: unknown) => run,
}));
vi.mock("./pool72", () => ({
  pool72: vi.fn(),
  skills72Of: async (ids: string[]) =>
    new Map(ids.map((id) => [id, { id: "invented-skill72", domain: "invented-domain" }])),
}));

import { CATALOG_SKILLS } from "@/data/curriculum/skill-catalog";
import { startReview } from "./play-runs";

const SKILL = CATALOG_SKILLS.find((s) => s.subject === "math")!.id;
const id = (n: number) => `00000000-0000-4000-8000-${String(n).padStart(12, "0")}`;
const REAL = id(1);
const row = (n: number, variantOf: string | null = null) => ({
  id: id(n),
  skill: SKILL,
  difficulty_level: 3,
  passage: null,
  question_text: `Invented question ${n}`,
  ...(variantOf
    ? {
        origin: "generated",
        generator: { checks: { source_id: variantOf, variant_family: `vf:${variantOf}` } },
      }
    : {}),
});
const miss = (n: number, at: string) => ({
  question_id: id(n),
  skill_id: SKILL,
  is_correct: false,
  answered_at: at,
});

beforeEach(() => {
  m.inserted = null;
  // the real question and three variants of it, plus two others
  m.pool = [row(1), row(2, REAL), row(3, REAL), row(4, REAL), row(10), row(11)];
});

describe("reviewing mistakes", () => {
  it("never loses a miss to the variant rule: a variant missed alone is always reviewed", async () => {
    for (let i = 0; i < 40; i++) {
      m.misses = [miss(3, "2026-12-02T10:00:00Z"), miss(10, "2026-12-01T10:00:00Z")];
      await startReview("user_invented", {});
      expect([...m.inserted!.sequence].sort()).toEqual([id(3), id(10)]);
    }
  });

  it("a miss and a variant of it, both missed, are not in one set; the others all are", async () => {
    m.misses = [
      miss(1, "2026-12-02T10:00:00Z"),
      miss(2, "2026-12-02T09:00:00Z"),
      miss(10, "2026-12-01T10:00:00Z"),
      miss(11, "2026-12-01T09:00:00Z"),
    ];
    await startReview("user_invented", {});
    const ids = m.inserted!.sequence;
    expect(ids.filter((x) => [id(1), id(2)].includes(x))).toEqual([id(1)]); // the real one
    expect(ids).toContain(id(10));
    expect(ids).toContain(id(11));
  });

  it("a missed variant stored under another catalog skill than its real question is reviewed", async () => {
    // the variant lives in the bank under its own catalog skill; its answer row keeps that skill
    const OWN = CATALOG_SKILLS.find((s) => s.subject === "math" && s.id !== SKILL)!.id;
    m.pool = [row(1), { ...row(5, REAL), skill: OWN }];
    m.misses = [{ ...miss(5, "2026-12-02T10:00:00Z"), skill_id: OWN }];
    await startReview("user_invented", {});
    expect(m.inserted?.sequence).toEqual([id(5)]);
    // under its real question's catalog skill the load would not find it
    m.inserted = null;
    m.misses = [miss(5, "2026-12-02T10:00:00Z")];
    await expect(startReview("user_invented", {})).rejects.toThrow("Nothing to review");
  });

  it("the questions a student chose to review are found, never dropped by the load", async () => {
    m.misses = [miss(4, "2026-12-02T10:00:00Z")];
    for (let i = 0; i < 20; i++) {
      await startReview("user_invented", { questionIds: [id(4)] });
      expect(m.inserted?.sequence).toEqual([id(4)]);
    }
  });
});
