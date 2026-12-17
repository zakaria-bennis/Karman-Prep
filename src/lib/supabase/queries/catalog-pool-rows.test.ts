// The one read (public.catalog_pool_rows) admits what the checks allow, on a bank with one question for
// each way a question can be left out (src/test/catalog-pool-fixture.ts), and a failed or slow read
// fails at once: no other reads are tried. The function is run here as its step-for-step port
// (src/test/memory-pool-rows.ts); catalog-pool-rows.pg.test.ts holds the SQL to that port. (Until
// 2026-12-06 these tests also held it to the old reads, which a failed call fell back to; that
// fallback took up to 73 seconds live and is gone.)
import { beforeEach, describe, expect, it, vi } from "vitest";
import { memorySupabase } from "@/test/memory-supabase";
import { memoryPoolRows } from "@/test/memory-pool-rows";
import { catalogPoolFixture, CASES, MATH, READING } from "@/test/catalog-pool-fixture";
import { readCatalogQuestionScope } from "@/lib/question-bank/catalog-question-scope";
import { numericAnswerSetFromEvidence } from "@/lib/question-bank/numeric-answer-set";
import type { QuizQuestionWithChoices } from "@/types/quiz";

vi.mock("server-only", () => ({}));

const fixture = catalogPoolFixture();
const rpc: Record<string, (args: Record<string, unknown>) => unknown> = {};
const db = memorySupabase(fixture.tables, { rpc });
vi.mock("@/lib/supabase/server", () => ({ createAdminClient: () => db.client }));

const {
  fetchCatalogQuestionPool,
  fetchCatalogQuestionPoolWithEvidence,
  fetchCatalogQuestionPoolsByIds,
} = await import("./catalog-question-pool");
const { admissionEvidence, PoolReadError, POOL_READ_LIMIT_MS, readPoolRows } =
  await import("./catalog-pool-rows");

const DROPPED = ["grader_votes", "figure_quality", "explanation_v2", "servable"];

/** What admission works from: each question less the columns the one read leaves out (choices in
 *  letter order), and each evidence as the check reads it. */
function checked(pool: { questions: QuizQuestionWithChoices[]; evidence?: Map<string, unknown> }) {
  const questions = pool.questions
    .map((q) => {
      const row = { ...q } as Record<string, unknown>;
      for (const key of DROPPED) delete row[key];
      row.answer_choices = [...(q.answer_choices ?? [])].sort((a, b) =>
        a.letter < b.letter ? -1 : 1
      );
      return row;
    })
    .sort((a, b) => ((a.id as string) < (b.id as string) ? -1 : 1));
  const evidence = Object.fromEntries(
    [...(pool.evidence ?? new Map())].map(([id, raw]) => {
      const scope = readCatalogQuestionScope(raw);
      return [
        id,
        { skill: scope.skill.id, tags: scope.tags, publication: scope.publicationAllowed },
      ];
    })
  );
  return { questions, evidence };
}

/** The call through the one read: one call, and no answer key read beside it. */
async function oneRead<T>(read: () => Promise<T>) {
  rpc.catalog_pool_rows = memoryPoolRows(() => db.tables);
  db.reset();
  const one = await read();
  expect(db.stats.byTable["rpc:catalog_pool_rows"]).toBe(1);
  expect(db.stats.byTable.answer_key_entries).toBeUndefined();
  return one;
}

beforeEach(() => {
  vi.spyOn(console, "error").mockImplementation(() => undefined);
});

describe("public.catalog_pool_rows admits what the checks allow", () => {
  const scopes = [
    { skill: MATH.id, practiceSet: false, maximumDifficulty: 7 },
    { skill: MATH.id, practiceSet: true, maximumDifficulty: 7 },
    { skill: MATH.id, practiceSet: false, maximumDifficulty: 6 },
    { skill: READING.id, practiceSet: false, maximumDifficulty: 7 },
  ];

  it.each(scopes)("a whole skill: %o", async ({ skill, practiceSet, maximumDifficulty }) => {
    const input = { skillId: skill, minimumDifficulty: 1, maximumDifficulty };
    const one = await oneRead(() =>
      fetchCatalogQuestionPoolWithEvidence(input, "practice", { practiceSet })
    );
    expect(one.questions.length).toBeGreaterThan(5);
    const plain = await oneRead(() => fetchCatalogQuestionPool(input, "practice", { practiceSet }));
    expect(checked({ questions: plain })).toEqual(checked({ questions: one.questions }));
  });

  it("the edge cases land where the checks put them", async () => {
    const input = { skillId: MATH.id, minimumDifficulty: 1, maximumDifficulty: 7 };
    const one = await oneRead(() =>
      fetchCatalogQuestionPoolWithEvidence(input, "practice", { practiceSet: true })
    );
    const read = new Set(one.questions.map((q) => q.id));
    const admitted = new Set(one.evidence.keys());
    const id = (place: number) => fixture.math[place];
    for (const out of [
      CASES.twoKeysSameSkill,
      CASES.notPublishable,
      CASES.questionIdNull,
      CASES.testPool,
      CASES.notInPracticePlan,
      CASES.wrongCluster,
      CASES.envelopeTwoTagLanes,
      CASES.staleSeal,
      CASES.draft,
    ])
      expect(admitted.has(id(out)), `case ${out}`).toBe(false);
    // read, but its evidence is ambiguous (a second key row of another skill)
    expect(read.has(id(CASES.secondKeyOtherSkill))).toBe(true);
    expect(admitted.has(id(CASES.secondKeyOtherSkill))).toBe(false);
    for (const kept of [CASES.numeric, CASES.generatedEnvelope, CASES.stableIdOnly])
      expect(admitted.has(id(kept)), `case ${kept}`).toBe(true);
    // level 7 is Pro's: never in the Practice plan's set
    expect(admitted.has(id(CASES.levelSeven))).toBe(false);
    const numeric = one.questions.find((q) => q.id === id(CASES.numeric))!;
    expect(numeric.reviewed_numeric_answers).toEqual(["12", "36"]);
    // no unservable generated question, on either path
    const generated = (fixture.tables.quiz_questions ?? []).filter((q) => q.origin === "generated");
    expect(one.questions.some((q) => generated.some((g) => g.id === q.id))).toBe(false);
  });

  it("chosen questions (onlyIds), including other skills' and generated ones", async () => {
    const generated = (fixture.tables.quiz_questions ?? [])
      .filter((q) => q.origin === "generated")
      .slice(0, 20)
      .map((q) => q.id as string);
    const onlyIds = [...fixture.math, ...fixture.reading.slice(0, 4), ...generated];
    for (const practiceSet of [false, true]) {
      const input = { skillId: MATH.id, minimumDifficulty: 1, maximumDifficulty: 7 };
      const one = await oneRead(() =>
        fetchCatalogQuestionPoolWithEvidence(input, "practice", { practiceSet, onlyIds })
      );
      expect(one.evidence.size).toBeGreaterThan(5);
      // never a question that was not asked for
      for (const q of one.questions) expect(onlyIds).toContain(q.id);
    }
  });

  it("several skills by id (fetchCatalogQuestionPoolsByIds)", async () => {
    const only = new Map([
      [MATH.id, fixture.math],
      [READING.id, [...fixture.reading, fixture.math[0]]],
    ]);
    for (const practiceSet of [false, true]) {
      const one = await oneRead(() =>
        fetchCatalogQuestionPoolsByIds(
          [MATH.id, READING.id],
          { minimumDifficulty: 1, maximumDifficulty: 7 },
          only,
          { practiceSet }
        )
      );
      for (const skill of [MATH.id, READING.id]) {
        expect(one.get(skill)!.evidence.size).toBeGreaterThan(5);
        for (const q of one.get(skill)!.questions) expect(only.get(skill)).toContain(q.id);
      }
    }
  });
});

describe("admissionEvidence keeps what the check reads", () => {
  const keys = (fixture.tables.answer_key_entries ?? []).map((k) => k.raw_model_response);
  const outcome = (raw: unknown) => {
    let scope: unknown;
    let numeric: unknown;
    try {
      const read = readCatalogQuestionScope(raw);
      scope = { skill: read.skill.id, tags: read.tags, publication: read.publicationAllowed };
    } catch (error) {
      scope = (error as Error).message;
    }
    try {
      numeric = numericAnswerSetFromEvidence(raw);
    } catch (error) {
      numeric = (error as Error).message;
    }
    return { scope, numeric };
  };

  it("the check answers the same on the slim evidence as on the whole", () => {
    for (const raw of keys) expect(outcome(admissionEvidence(raw))).toEqual(outcome(raw));
  });

  it("keeps nulls, leaves absent keys absent, and drops everything else", () => {
    expect(
      admissionEvidence({ question_id: null, reviewer_notes: "x", approved_tags: { a: 1 } })
    ).toEqual({
      question_id: null,
      approved_tags: { a: 1 },
    });
    expect(
      admissionEvidence({
        kind: "independently_confirmed_generated",
        generated_key_artifact_sha256: "f",
        generator: { seed: 1 },
        evidence: { stable_question_id: "s", transcript: "t", numeric_answer_set: null },
      })
    ).toEqual({
      kind: "independently_confirmed_generated",
      generated_key_artifact_sha256: "f",
      evidence: { stable_question_id: "s", numeric_answer_set: null },
    });
    for (const value of [null, "text", 3, [1, 2], { evidence: [1] }])
      expect(admissionEvidence(value)).toEqual(value);
  });

  it("is smaller than the whole evidence", () => {
    const whole = keys.reduce<number>((n, raw) => n + JSON.stringify(raw).length, 0);
    const slim = keys.reduce<number>(
      (n, raw) => n + JSON.stringify(admissionEvidence(raw)).length,
      0
    );
    expect(slim).toBeLessThan(whole);
  });
});

describe("the start's timing line", () => {
  it("times the one read as pool_rows, with the rows it brought", async () => {
    const { timedStart } = await import("@/lib/perf/start-timing");
    rpc.catalog_pool_rows = memoryPoolRows(() => db.tables);
    const log = vi.spyOn(console, "log").mockImplementation(() => {});
    const input = { skillId: MATH.id, minimumDifficulty: 1, maximumDifficulty: 7 };
    const pool = await timedStart("practice", () => fetchCatalogQuestionPool(input));
    const line = log.mock.calls.map((call) => String(call[0])).find((l) => l.startsWith("[start"));
    log.mockRestore();
    expect(pool.length).toBeGreaterThan(0);
    expect(line).toMatch(
      /^\[start-timing\] mode=practice total=\d+ms rows=\d+ steps=.*pool_rows \d+\/\d+/
    );
  });
});

describe("a failed or slow one read", () => {
  const input = { skillId: MATH.id, minimumDifficulty: 1, maximumDifficulty: 7 };

  it("fails the read and tries no other reads", async () => {
    rpc.catalog_pool_rows = () => {
      throw new Error("canceling statement due to statement timeout");
    };
    db.reset();
    await expect(fetchCatalogQuestionPool(input)).rejects.toBeInstanceOf(PoolReadError);
    expect(db.stats.byTable.answer_key_entries).toBeUndefined();
    expect(db.stats.byTable.quiz_questions).toBeUndefined();
  });

  it("gives up at the limit", async () => {
    vi.useFakeTimers();
    try {
      rpc.catalog_pool_rows = () => new Promise(() => undefined);
      const read = fetchCatalogQuestionPool(input);
      const failed = expect(read).rejects.toBeInstanceOf(PoolReadError);
      await vi.advanceTimersByTimeAsync(POOL_READ_LIMIT_MS + 1);
      await failed;
    } finally {
      vi.useRealTimers();
    }
  });

  it("gives up at a shared deadline sooner than the limit, and never starts past it", async () => {
    vi.useFakeTimers();
    try {
      let calls = 0;
      rpc.catalog_pool_rows = () => (calls++, new Promise(() => undefined));
      const query = {
        skills: [MATH.id],
        groups: [{ id: MATH.id, kind: "catalog" as const }],
        minimumDifficulty: 1,
        maximumDifficulty: 7,
        practiceSet: false,
        perGroup: 7,
        deadline: Date.now() + 1000,
      };
      const read = readPoolRows(query);
      const failed = expect(read).rejects.toBeInstanceOf(PoolReadError);
      await vi.advanceTimersByTimeAsync(1001);
      await failed;
      await expect(readPoolRows(query)).rejects.toBeInstanceOf(PoolReadError);
      expect(calls).toBe(1);
      // with less than MIN_READ_MS left, no read is started
      await expect(readPoolRows({ ...query, deadline: Date.now() + 200 })).rejects.toBeInstanceOf(
        PoolReadError
      );
      expect(calls).toBe(1);
    } finally {
      vi.useRealTimers();
    }
  });
});
