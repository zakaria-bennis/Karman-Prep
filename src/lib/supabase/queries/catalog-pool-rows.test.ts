// The one read (public.catalog_pool_rows) and the old reads admit the same questions with the same
// checked evidence, on a bank with one question for each way a question can be left out
// (src/test/catalog-pool-fixture.ts). The function is run here as its step-for-step port
// (src/test/memory-pool-rows.ts); catalog-pool-rows.pg.test.ts holds the SQL to that port.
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
const { admissionEvidence, forgetPoolRowsState } = await import("./catalog-pool-rows");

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

/** The same call both ways: the one read, then the old reads (no function). */
async function bothWays<T>(read: () => Promise<T>) {
  rpc.catalog_pool_rows = memoryPoolRows(() => db.tables);
  forgetPoolRowsState();
  db.reset();
  const one = await read();
  const oneStats = { ...db.stats.byTable };
  delete rpc.catalog_pool_rows;
  forgetPoolRowsState();
  db.reset();
  const old = await read();
  const oldStats = { ...db.stats.byTable };
  expect(oneStats["rpc:catalog_pool_rows"]).toBe(1);
  expect(oneStats.answer_key_entries).toBeUndefined();
  expect(oldStats.answer_key_entries).toBeGreaterThan(0);
  return { one, old };
}

beforeEach(() => {
  vi.spyOn(console, "error").mockImplementation(() => undefined);
});

describe("public.catalog_pool_rows admits what the old reads admit", () => {
  const scopes = [
    { skill: MATH.id, practiceSet: false, maximumDifficulty: 7 },
    { skill: MATH.id, practiceSet: true, maximumDifficulty: 7 },
    { skill: MATH.id, practiceSet: false, maximumDifficulty: 6 },
    { skill: READING.id, practiceSet: false, maximumDifficulty: 7 },
  ];

  it.each(scopes)("a whole skill: %o", async ({ skill, practiceSet, maximumDifficulty }) => {
    const input = { skillId: skill, minimumDifficulty: 1, maximumDifficulty };
    const { one, old } = await bothWays(() =>
      fetchCatalogQuestionPoolWithEvidence(input, "practice", { practiceSet })
    );
    expect(checked(one)).toEqual(checked(old));
    expect(one.questions.length).toBeGreaterThan(5);
    const plain = await bothWays(() =>
      fetchCatalogQuestionPool(input, "practice", { practiceSet })
    );
    expect(checked({ questions: plain.one })).toEqual(checked({ questions: plain.old }));
  });

  it("the edge cases land where the checks put them", async () => {
    const input = { skillId: MATH.id, minimumDifficulty: 1, maximumDifficulty: 7 };
    const { one } = await bothWays(() =>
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
      const { one, old } = await bothWays(() =>
        fetchCatalogQuestionPoolWithEvidence(input, "practice", { practiceSet, onlyIds })
      );
      expect(checked(one)).toEqual(checked(old));
      expect(one.evidence.size).toBeGreaterThan(5);
    }
  });

  it("several skills by id (fetchCatalogQuestionPoolsByIds)", async () => {
    const only = new Map([
      [MATH.id, fixture.math],
      [READING.id, [...fixture.reading, fixture.math[0]]],
    ]);
    for (const practiceSet of [false, true]) {
      const { one, old } = await bothWays(() =>
        fetchCatalogQuestionPoolsByIds(
          [MATH.id, READING.id],
          { minimumDifficulty: 1, maximumDifficulty: 7 },
          only,
          { practiceSet }
        )
      );
      for (const skill of [MATH.id, READING.id]) {
        expect(checked(one.get(skill)!)).toEqual(checked(old.get(skill)!));
        expect(one.get(skill)!.evidence.size).toBeGreaterThan(5);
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
    forgetPoolRowsState();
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
