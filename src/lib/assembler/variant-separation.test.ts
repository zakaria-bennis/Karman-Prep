import { beforeEach, describe, expect, it, vi } from "vitest";

/**
 * Variant separation: a real question and three generated variants of it (new numbers, same wording)
 * never meet in one set, in any mode; a bank with no generated rows is served exactly as before.
 * Invented rows only.
 */
const m = vi.hoisted(() => ({
  pool: [] as Record<string, unknown>[],
  /** The real-question check: one call a load, given every skill's rows */
  sourceCheck: vi.fn(async <T>(rows: T[]) => rows),
}));

vi.mock("server-only", () => ({}));
vi.mock("@/lib/supabase/server", () => ({ createAdminClient: () => ({}) }));
vi.mock("@/lib/supabase/queries/catalog-question-pool", () => ({
  withPracticeSources: m.sourceCheck,
  fetchCatalogQuestionPool: async (input: { skillId: string; maximumDifficulty: number }) =>
    m.pool.filter(
      (r) => r.skill === input.skillId && Number(r.difficulty_level) <= input.maximumDifficulty
    ),
  // the bank's readers: the same rows, with their evidence (admitCatalogPool is a stand-in here)
  fetchCatalogQuestionPoolWithEvidence: async (input: {
    skillId: string;
    maximumDifficulty: number;
  }) => ({
    questions: m.pool.filter(
      (r) => r.skill === input.skillId && Number(r.difficulty_level) <= input.maximumDifficulty
    ),
    evidence: new Map(),
  }),
  fetchCatalogQuestionPoolsByIds: async (
    skillIds: string[],
    difficulty: { maximumDifficulty: number }
  ) =>
    new Map(
      skillIds.map((skillId) => [
        skillId,
        {
          questions: m.pool.filter(
            (r) => r.skill === skillId && Number(r.difficulty_level) <= difficulty.maximumDifficulty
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

import { CATALOG_SKILLS } from "@/data/curriculum/skill-catalog";
import { selectDailyTen, type DailyCandidate } from "@/lib/daily-ten/select";
import { loadAdmittedBank, questionFamily, separateVariants, type AdmittedBank } from "./bank";
import { assembleDomainQuiz } from "./forms";
import { practiceSetPool } from "./set-pool";
import { oneOfEachVariantFamily, variantGroup } from "./variant-family";
import type { QuizQuestionWithChoices } from "@/types/quiz";

const MATH = CATALOG_SKILLS.find((s) => s.subject === "math")!;
const MATH2 = CATALOG_SKILLS.find((s) => s.subject === "math" && s.id !== MATH.id)!;
const READING = CATALOG_SKILLS.find((s) => s.subject !== "math")!;
const id = (n: number) => `00000000-0000-4000-8000-${String(n).padStart(12, "0")}`;
const REAL = id(1);
const FAMILY = [REAL, id(2), id(3), id(4)];

/** An invented row. `variantOf` makes it a generated variant of that real question. */
const row = (
  n: number,
  skill = MATH.id,
  variantOf: string | null = null,
  difficulty = (n % 5) + 1
) => ({
  id: id(n),
  skill,
  difficulty_level: difficulty,
  passage: null,
  question_text: `Invented question ${n}: what is ${n} plus ${n}?`,
  ...(variantOf
    ? {
        origin: "generated",
        generator: { checks: { source_id: variantOf, variant_family: `vf:${variantOf}` } },
      }
    : {}),
});

const withVariants = () => [
  row(1),
  row(2, MATH.id, REAL),
  row(3, MATH.id, REAL),
  row(4, MATH.id, REAL),
  ...Array.from({ length: 12 }, (_, i) => row(10 + i)),
  ...Array.from({ length: 12 }, (_, i) => row(30 + i, READING.id)),
];
const allReal = () => [
  ...Array.from({ length: 16 }, (_, i) => row(10 + i)),
  ...Array.from({ length: 12 }, (_, i) => row(30 + i, READING.id)),
];

/** How many of the real question and its variants one set holds. */
const ofFamily = (ids: readonly string[]) => ids.filter((x) => FAMILY.includes(x)).length;

const load = () => loadAdmittedBank([MATH.id, READING.id], 7);

/** Every mode's set, built from one load of the bank. */
function everySet(bank: AdmittedBank, seed: string): Record<string, string[]> {
  const candidates = new Map<string, DailyCandidate[]>();
  for (const item of bank.items)
    candidates.set(item.skillId, [
      ...(candidates.get(item.skillId) ?? []),
      {
        questionId: item.id,
        skillId: item.skillId,
        difficulty: item.difficulty,
        family: item.family,
        answeredAt: null,
      },
    ]);
  const daily = selectDailyTen({
    skills: [MATH, READING].map((s) => ({
      skillId: s.id,
      section: s.subject === "math" ? ("math" as const) : ("reading" as const),
      level: 1 as never,
      lastPracticedAt: null,
      mastery: null,
    })),
    candidates,
    maxDifficulty: 7,
    now: new Date("2026-12-02T12:00:00Z"),
    seed,
  });
  return {
    // skill sets, endless and review runs draw from a frozen pool of one load
    "skill set pool": practiceSetPool(bank.items, new Set()),
    "endless pool": bank.items.map((i) => i.id),
    "domain quiz": assembleDomainQuiz(bank.items, {
      domainId: MATH.domainId,
      maxDifficulty: 7,
      seed,
    }).map((i) => i.id),
    "daily 10": daily.map((p) => p.questionId),
  };
}

beforeEach(() => {
  m.pool = withVariants();
});

describe("a real question and three variants of it", () => {
  it("are never two in one set, in every mode, over many loads, whatever the student has answered", async () => {
    const histories = [undefined, new Set([REAL]), new Set([REAL, id(2)]), new Set(FAMILY)];
    for (let i = 0; i < 120; i++) {
      const bank = await loadAdmittedBank([MATH.id, READING.id], 7, false, undefined, {
        answered: histories[i % histories.length],
      });
      expect(ofFamily(bank.items.map((x) => x.id))).toBe(1);
      expect(ofFamily([...bank.snapshots.keys()])).toBe(1);
      for (const [mode, ids] of Object.entries(everySet(bank, `s${i}`)))
        expect(ofFamily(ids), mode).toBeLessThanOrEqual(1);
    }
  });

  it("372 M2: keeps the real question when the load does not know the student", async () => {
    for (let i = 0; i < 30; i++)
      expect((await load()).items.filter((x) => FAMILY.includes(x.id)).map((x) => x.id)).toEqual([
        REAL,
      ]);
  });

  it("372 M2: keeps one the student has not answered, the real one first", async () => {
    const kept = async (answered: Set<string>) =>
      (await loadAdmittedBank([MATH.id], 7, false, undefined, { answered })).items.filter((x) =>
        FAMILY.includes(x.id)
      )[0].id;
    // the real one not yet answered: the real one, even when a variant was done
    for (let i = 0; i < 20; i++) expect(await kept(new Set([id(2)]))).toBe(REAL);
    // the real one done: a fresh variant, any of the three over many loads
    const fresh = new Set<string>();
    for (let i = 0; i < 120; i++) fresh.add(await kept(new Set([REAL])));
    expect([...fresh].sort()).toEqual([id(2), id(3), id(4)]);
    // the real one and one variant done: only the other two
    for (let i = 0; i < 40; i++)
      expect([id(3), id(4)]).toContain(await kept(new Set([REAL, id(2)])));
    // every one done: back to the real one
    for (let i = 0; i < 20; i++) expect(await kept(new Set(FAMILY))).toBe(REAL);
    // the answers may arrive as a promise, read alongside the load
    const bank = await loadAdmittedBank([MATH.id], 7, false, undefined, {
      answered: Promise.resolve(new Set([REAL, id(2), id(3)])),
    });
    expect(bank.items.filter((x) => FAMILY.includes(x.id)).map((x) => x.id)).toEqual([id(4)]);
  });

  it("372 HIGH 1: a load that looks up owned questions keeps every one", async () => {
    const bank = await loadAdmittedBank([MATH.id], 7, false, undefined, { separate: false });
    expect(ofFamily(bank.items.map((x) => x.id))).toBe(4);
  });

  it("a seeded build keeps the same variant every time, and seeds differ", () => {
    const items = [id(2), id(3), id(4)].map((x) => ({ id: x, family: `vf:${REAL}` }));
    const pick = (seed: string) =>
      oneOfEachVariantFamily(items, { seed, random: () => Math.random() })[0].id;
    for (const seed of ["s1", "s2", "s3"]) {
      const first = pick(seed);
      for (let i = 0; i < 20; i++) expect(pick(seed)).toBe(first);
    }
    expect(new Set(Array.from({ length: 30 }, (_, i) => pick(`seed-${i}`))).size).toBeGreaterThan(
      1
    );
  });

  it("a variant_family without the vf: prefix falls back to checks.source_id", () => {
    const fam = (checks: Record<string, unknown>) =>
      questionFamily({
        ...row(9),
        origin: "generated",
        generator: { checks },
      } as unknown as QuizQuestionWithChoices);
    expect(fam({ source_id: REAL, variant_family: REAL })).toBe(`vf:${REAL}`);
    expect(fam({ source_id: REAL, variant_family: "" })).toBe(`vf:${REAL}`);
  });

  it("372 M4: a row stored before variant_family falls back to checks.source_id, unless graded new", () => {
    const fam = (checks: Record<string, unknown>) =>
      questionFamily({
        ...row(9),
        origin: "generated",
        generator: { checks },
      } as unknown as QuizQuestionWithChoices);
    expect(fam({ source_id: REAL })).toBe(`vf:${REAL}`);
    expect(fam({ source_id: REAL, variant_family: `vf:${REAL}` })).toBe(`vf:${REAL}`);
    // the loader wrote null: graded new, a question of its own
    expect(fam({ source_id: REAL, variant_family: null })).toMatch(/^text:/);
    expect(fam({ source_id: REAL, graders: { similarity: { verdict: "new" } } })).toMatch(/^text:/);
    expect(fam({})).toMatch(/^text:/);
    // an original row is never a variant, whatever its generator field holds
    expect(
      questionFamily({
        ...row(9),
        origin: "original",
        generator: { checks: { variant_family: `vf:${REAL}` } },
      } as unknown as QuizQuestionWithChoices)
    ).toMatch(/^text:/);
  });

  it("siblings share a family, and a variant's group is its real question's", () => {
    const variant = row(2, MATH.id, REAL) as unknown as QuizQuestionWithChoices;
    expect(questionFamily(variant)).toBe(`vf:${REAL}`);
    expect(variantGroup({ id: REAL, family: "text:abc" })).toBe(`vf:${REAL}`);
    expect(variantGroup({ id: id(2), family: questionFamily(variant) })).toBe(`vf:${REAL}`);
  });

  it("Daily 10: two loads merged keep one between them", async () => {
    m.pool = [row(1), ...Array.from({ length: 6 }, (_, i) => row(10 + i))];
    const first = await loadAdmittedBank([MATH.id], 7);
    m.pool = [
      row(3, MATH2.id, REAL),
      ...Array.from({ length: 6 }, (_, i) => row(50 + i, MATH2.id)),
    ];
    const more = await loadAdmittedBank([MATH2.id], 7);
    for (let i = 0; i < 20; i++) {
      const merged = separateVariants({
        items: [...first.items, ...more.items],
        snapshots: new Map([...first.snapshots, ...more.snapshots]),
      });
      expect(ofFamily(merged.items.map((x) => x.id))).toBe(1);
      expect(merged.items).toHaveLength(first.items.length + more.items.length - 1);
    }
  });
});

describe("the real questions behind variants", () => {
  it("are checked once for a whole load, every skill's rows together", async () => {
    m.sourceCheck.mockClear();
    await loadAdmittedBank([MATH.id, READING.id], 7);
    expect(m.sourceCheck).toHaveBeenCalledTimes(1);
    const rows = m.sourceCheck.mock.calls[0][0] as { id: string }[];
    expect(rows.map((r) => r.id).sort()).toEqual(m.pool.map((r) => r.id as string).sort());
  });

  it("a variant the check leaves out is not served", async () => {
    m.sourceCheck.mockImplementationOnce(async <T>(rows: T[]) =>
      rows.filter((r) => !FAMILY.slice(1).includes((r as { id: string }).id))
    );
    const bank = await load();
    expect(bank.items.filter((x) => FAMILY.includes(x.id)).map((x) => x.id)).toEqual([REAL]);
  });
});

describe("with no generated rows", () => {
  it("the bank is exactly what it was before the guard: same items, same order, same families", async () => {
    m.pool = allReal();
    const bank = await load();
    // the loader reads skills in catalog order, each skill's rows in pool order
    const rank = (r: Record<string, unknown>) => CATALOG_SKILLS.findIndex((k) => k.id === r.skill);
    const before = [...m.pool]
      .sort((a, b) => rank(a) - rank(b))
      .map((r) => ({
        id: r.id,
        family: questionFamily(r as unknown as QuizQuestionWithChoices),
      }));
    expect(bank.items.map((x) => ({ id: x.id, family: x.family }))).toEqual(before);
    expect(before.every((b) => b.family.startsWith("text:"))).toBe(true);
    // and every mode picks the same set whatever the guard's random draw
    const once = everySet(bank, "seed");
    const guardedAgain = separateVariants(bank);
    expect(guardedAgain).toBe(bank);
    expect(everySet(guardedAgain, "seed")).toEqual(once);
  });

  it("the helper returns every item, in order, for any draw", () => {
    const items = Array.from({ length: 30 }, (_, i) => ({ id: id(i), family: `text:${i % 7}` }));
    for (const r of [0, 0.5, 0.999])
      expect(oneOfEachVariantFamily(items, { random: () => r })).toEqual(items);
  });
});
