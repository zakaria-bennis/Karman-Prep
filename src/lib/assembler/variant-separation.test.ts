import { beforeEach, describe, expect, it, vi } from "vitest";

/**
 * Variant separation: a real question and three generated variants of it (new numbers, same wording)
 * never meet in one set, in any mode; a bank with no generated rows is served exactly as before.
 * Invented rows only.
 */
const m = vi.hoisted(() => ({ pool: [] as Record<string, unknown>[] }));

vi.mock("server-only", () => ({}));
vi.mock("@/lib/supabase/server", () => ({ createAdminClient: () => ({}) }));
vi.mock("@/lib/supabase/queries/catalog-question-pool", () => ({
  fetchCatalogQuestionPool: async (input: { skillId: string; maximumDifficulty: number }) =>
    m.pool.filter(
      (r) => r.skill === input.skillId && Number(r.difficulty_level) <= input.maximumDifficulty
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
  it("are never two in one set, in every mode, over many loads; each member still gets served", async () => {
    const served = new Set<string>();
    for (let i = 0; i < 120; i++) {
      const bank = await load();
      expect(ofFamily(bank.items.map((x) => x.id))).toBe(1);
      expect(ofFamily([...bank.snapshots.keys()])).toBe(1);
      for (const [mode, ids] of Object.entries(everySet(bank, `s${i}`)))
        expect(ofFamily(ids), mode).toBeLessThanOrEqual(1);
      served.add(bank.items.find((x) => FAMILY.includes(x.id))!.id);
    }
    // the guard picks among them at random: the variants are used, and so is the real one
    expect([...served].sort()).toEqual([...FAMILY].sort());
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
    for (const r of [0, 0.5, 0.999]) expect(oneOfEachVariantFamily(items, () => r)).toEqual(items);
  });
});
