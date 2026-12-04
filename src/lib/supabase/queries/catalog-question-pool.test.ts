import { beforeEach, describe, expect, it, vi } from "vitest";
import {
  approvedCatalogEvidence,
  catalogQuestion,
  catalogSkillId,
} from "../../../../tests/fixtures/approved-catalog";
import type { QuizQuestionWithChoices } from "@/types/quiz";
import { catalogQuestionPayloadHash } from "@/lib/question-bank/catalog-question-scope";

const fixture = vi.hoisted(() => ({
  keys: [] as unknown[],
  questions: [] as unknown[],
  calls: [] as unknown[][],
  error: false,
  /** The real questions a variant read finds (the database applies origin and pool). */
  sources: [] as { id: string }[],
  sourceError: false,
}));
vi.mock("@/lib/supabase/server", () => ({
  createAdminClient: () => ({
    from(table: string) {
      fixture.calls.push(["from", table]);
      let range = [0, 9999];
      let selected: unknown = null;
      const query = {
        select(value: unknown) {
          selected = value;
          fixture.calls.push(["select", value]);
          return query;
        },
        or(value: unknown) {
          fixture.calls.push(["or", value]);
          return query;
        },
        eq(column: string, value: unknown) {
          fixture.calls.push(["eq", column, value]);
          return query;
        },
        in(column: string, value: unknown) {
          fixture.calls.push(["in", column, value]);
          return query;
        },
        gte(column: string, value: unknown) {
          fixture.calls.push(["gte", column, value]);
          return query;
        },
        filter(column: string, operator: string, value: unknown) {
          fixture.calls.push(["filter", column, operator, value]);
          return query;
        },
        lte(column: string, value: unknown) {
          fixture.calls.push(["lte", column, value]);
          return query;
        },
        order(column: string) {
          fixture.calls.push(["order", column]);
          return query;
        },
        range(start: number, end: number) {
          range = [start, end];
          fixture.calls.push(["range", start, end]);
          return query;
        },
        then(resolve: (result: unknown) => unknown) {
          return Promise.resolve(
            resolve({
              data: (table === "answer_key_entries"
                ? fixture.keys
                : selected === "id"
                  ? fixture.sources
                  : fixture.questions
              ).slice(range[0], range[1] + 1),
              error:
                fixture.error || (fixture.sourceError && selected === "id")
                  ? { message: "synthetic failure" }
                  : null,
            })
          );
        },
      };
      return query;
    },
  }),
}));
import { fetchCatalogQuestionPool, withPracticeSources } from "./catalog-question-pool";

beforeEach(() => {
  vi.spyOn(console, "error").mockImplementation(() => {});
  fixture.keys = [];
  fixture.questions = [];
  fixture.calls = [];
  fixture.error = false;
  fixture.sources = [];
  fixture.sourceError = false;
});
describe("canonical skill pool query", () => {
  it("reads official and generated tag paths and uses publication/domain/difficulty gates without node mapping", async () => {
    const evidence = approvedCatalogEvidence();
    fixture.keys = [
      { question_id: "q1", raw_model_response: evidence },
      {
        question_id: "q2",
        raw_model_response: {
          kind: "independently_confirmed_generated",
          evidence: approvedCatalogEvidence("second"),
        },
      },
    ];
    fixture.questions = [catalogQuestion("q1"), catalogQuestion("q2")];
    expect(
      await fetchCatalogQuestionPool({
        skillId: catalogSkillId,
        minimumDifficulty: 2,
        maximumDifficulty: 5,
      })
    ).toHaveLength(2);
    expect(fixture.calls).toContainEqual([
      "or",
      `raw_model_response->approved_tags->>catalog_skill_id.eq.${catalogSkillId},raw_model_response->evidence->approved_tags->>catalog_skill_id.eq.${catalogSkillId}`,
    ]);
    expect(fixture.calls).toContainEqual(["eq", "is_live", true]);
    expect(fixture.calls).toContainEqual([
      "in",
      "publish_status",
      ["publish_ready", "publish_ready_with_verified_repair"],
    ]);
    expect(fixture.calls).toContainEqual(["eq", "domain", "algebra"]);
    expect(fixture.calls).toContainEqual(["filter", "pool", "eq", "practice"]);
    expect(fixture.calls).toContainEqual(["gte", "difficulty_level", 2]);
    expect(fixture.calls).toContainEqual(["lte", "difficulty_level", 5]);
    expect(fixture.calls.some((call) => call[1] === "node_id" || call[1] === "concept_slug")).toBe(
      false
    );
  });

  it("leaves out a generated variant whose real question is not an original practice question", async () => {
    const variant = (id: string, source: string) => {
      const question = {
        ...catalogQuestion(id),
        origin: "generated",
        generator: { checks: { source_id: source, variant_family: `vf:${source}` } },
      } as unknown as QuizQuestionWithChoices;
      const evidence = approvedCatalogEvidence(`stable-${id}`);
      evidence.approved_tags.question_payload_sha256 = catalogQuestionPayloadHash(question);
      return { question, evidence };
    };
    const ok = variant("v-practice", "real-practice");
    const held = variant("v-held", "real-test-pool");
    fixture.keys = [
      { question_id: "q1", raw_model_response: approvedCatalogEvidence() },
      { question_id: "v-practice", raw_model_response: ok.evidence },
      { question_id: "v-held", raw_model_response: held.evidence },
    ];
    fixture.questions = [catalogQuestion("q1"), ok.question, held.question];
    // the database returns only the real questions that are original and in the practice pool
    fixture.sources = [{ id: "real-practice" }];
    const pool = await fetchCatalogQuestionPool({ skillId: catalogSkillId });
    expect(pool.map((row) => row.id)).toEqual(["q1", "v-practice"]);
    expect(fixture.calls.filter((c) => c[0] === "in" && c[1] === "id").at(-1)).toEqual([
      "in",
      "id",
      ["real-test-pool", "real-practice"],
    ]);
    expect(fixture.calls).toContainEqual(["filter", "origin", "eq", "original"]);
    expect(console.error).toHaveBeenCalledWith(
      expect.stringMatching(/v-held.*not a live original/)
    );
  });

  it("asks the real questions to be live and ready to publish too", async () => {
    const question = {
      ...catalogQuestion("v1"),
      origin: "generated",
      generator: { checks: { source_id: "real-1", variant_family: "vf:real-1" } },
    } as unknown as QuizQuestionWithChoices;
    const evidence = approvedCatalogEvidence("stable-v1");
    evidence.approved_tags.question_payload_sha256 = catalogQuestionPayloadHash(question);
    fixture.keys = [{ question_id: "v1", raw_model_response: evidence }];
    fixture.questions = [question];
    fixture.sources = [{ id: "real-1" }];
    expect((await fetchCatalogQuestionPool({ skillId: catalogSkillId })).map((q) => q.id)).toEqual([
      "v1",
    ]);
    const afterSourceSelect = fixture.calls.slice(
      fixture.calls.findIndex((c) => c[0] === "select" && c[1] === "id")
    );
    expect(afterSourceSelect).toContainEqual(["eq", "is_live", true]);
    expect(afterSourceSelect).toContainEqual([
      "in",
      "publish_status",
      ["publish_ready", "publish_ready_with_verified_repair"],
    ]);
    expect(afterSourceSelect).toContainEqual(["filter", "pool", "eq", "practice"]);
  });

  it("when the real questions cannot be read, leaves out only the variants, and says so once", async () => {
    const question = {
      ...catalogQuestion("v1"),
      origin: "generated",
      generator: { checks: { source_id: "real-1", variant_family: "vf:real-1" } },
    } as unknown as QuizQuestionWithChoices;
    const evidence = approvedCatalogEvidence("stable-v1");
    evidence.approved_tags.question_payload_sha256 = catalogQuestionPayloadHash(question);
    fixture.keys = [
      { question_id: "q1", raw_model_response: approvedCatalogEvidence() },
      { question_id: "v1", raw_model_response: evidence },
    ];
    fixture.questions = [catalogQuestion("q1"), question];
    fixture.sourceError = true;
    const pool = await fetchCatalogQuestionPool({ skillId: catalogSkillId });
    expect(pool.map((q) => q.id)).toEqual(["q1"]);
    const said = vi
      .mocked(console.error)
      .mock.calls.filter((c) => String(c[0]).includes("could not be read"));
    expect(said).toHaveLength(1);
  });

  it("a caller that must tell a failed read from a gone question gets the error, not a shorter list", async () => {
    const variant = {
      ...catalogQuestion("v1"),
      origin: "generated",
      generator: { checks: { source_id: "real-1", variant_family: "vf:real-1" } },
    } as unknown as QuizQuestionWithChoices;
    const rows = [catalogQuestion("q1"), variant];
    fixture.sourceError = true;
    // the strict caller (the day's challenge check): the read failure comes through
    await expect(withPracticeSources(rows, { onReadError: "throw" })).rejects.toThrow(
      "synthetic failure"
    );
    // every other caller keeps the leave-out rule
    expect((await withPracticeSources(rows)).map((q) => q.id)).toEqual(["q1"]);
    // and when the read works, the strict caller gets the variant whose real question is live
    fixture.sourceError = false;
    fixture.sources = [{ id: "real-1" }];
    expect((await withPracticeSources(rows, { onReadError: "throw" })).map((q) => q.id)).toEqual([
      "q1",
      "v1",
    ]);
  });

  it("a caller that checks a whole load itself gets the variants unchecked", async () => {
    const question = {
      ...catalogQuestion("v1"),
      origin: "generated",
      generator: { checks: { source_id: "real-1", variant_family: "vf:real-1" } },
    } as unknown as QuizQuestionWithChoices;
    const evidence = approvedCatalogEvidence("stable-v1");
    evidence.approved_tags.question_payload_sha256 = catalogQuestionPayloadHash(question);
    fixture.keys = [{ question_id: "v1", raw_model_response: evidence }];
    fixture.questions = [question];
    const pool = await fetchCatalogQuestionPool({ skillId: catalogSkillId }, "practice", {
      deferSourceCheck: true,
    });
    expect(pool.map((q) => q.id)).toEqual(["v1"]);
    expect(fixture.calls.filter((c) => c[0] === "select" && c[1] === "id")).toEqual([]);
  });

  it("reads no real questions when the pool holds no variant", async () => {
    fixture.keys = [{ question_id: "q1", raw_model_response: approvedCatalogEvidence() }];
    fixture.questions = [catalogQuestion("q1")];
    expect(await fetchCatalogQuestionPool({ skillId: catalogSkillId })).toHaveLength(1);
    expect(fixture.calls.filter((c) => c[0] === "select" && c[1] === "id")).toEqual([]);
  });

  it("keeps private pilot tags out of playable pools and drops only the duplicated question", async () => {
    fixture.keys = [
      { question_id: "held", raw_model_response: approvedCatalogEvidence("held", false) },
    ];
    expect(await fetchCatalogQuestionPool({ skillId: catalogSkillId })).toEqual([]);
    expect(fixture.calls).not.toContainEqual(["from", "quiz_questions"]);
    fixture.keys = [
      { question_id: "q1", raw_model_response: approvedCatalogEvidence("first") },
      { question_id: "q1", raw_model_response: approvedCatalogEvidence("first") },
      { question_id: "q2", raw_model_response: approvedCatalogEvidence("second") },
    ];
    fixture.questions = [catalogQuestion("q2")];
    const pool = await fetchCatalogQuestionPool({ skillId: catalogSkillId });
    expect(pool.map((row) => row.id)).toEqual(["q2"]);
    expect(console.error).toHaveBeenCalledWith(expect.stringMatching(/q1.*ambiguous/));
    expect(fixture.calls).toContainEqual(["in", "id", ["q2"]]);
  });

  it("skips unreadable or out-of-scope evidence without losing the rest of the skill", async () => {
    const otherSkill = JSON.parse(JSON.stringify(approvedCatalogEvidence("other")));
    otherSkill.approved_tags.catalog_skill_id = "ma-skill-linear-equations-in-two-variables";
    otherSkill.approved_tags.skill_label = "Linear equations in two variables";
    otherSkill.D_original_record.selectable_skill = "Linear equations in two variables";
    fixture.keys = [
      { question_id: "bad", raw_model_response: { approved_tags: { catalog_skill_id: "x" } } },
      { question_id: "other", raw_model_response: otherSkill },
      { question_id: "q1", raw_model_response: approvedCatalogEvidence() },
    ];
    fixture.questions = [catalogQuestion("q1")];
    const pool = await fetchCatalogQuestionPool({ skillId: catalogSkillId });
    expect(pool.map((row) => row.id)).toEqual(["q1"]);
    expect(console.error).toHaveBeenCalledWith(expect.stringMatching(/bad/));
    expect(console.error).toHaveBeenCalledWith(expect.stringMatching(/other/));
  });

  it("skips an edited delivered question or an absent frozen delivery seal, keeping the rest", async () => {
    const evidence = approvedCatalogEvidence();
    fixture.keys = [
      { question_id: "q1", raw_model_response: evidence },
      { question_id: "q2", raw_model_response: approvedCatalogEvidence("second") },
    ];
    fixture.questions = [
      { ...catalogQuestion("q1"), question_text: "Changed after review" },
      catalogQuestion("q2"),
    ];
    expect((await fetchCatalogQuestionPool({ skillId: catalogSkillId })).map((q) => q.id)).toEqual([
      "q2",
    ]);
    expect(console.error).toHaveBeenCalledWith(expect.stringMatching(/q1.*snapshot differs/));
    fixture.questions = [catalogQuestion("q1")];
    const unsealed = JSON.parse(JSON.stringify(evidence));
    delete unsealed.approved_tags.question_payload_sha256;
    fixture.keys = [{ question_id: "q1", raw_model_response: unsealed }];
    expect(await fetchCatalogQuestionPool({ skillId: catalogSkillId })).toEqual([]);
  });

  it("filters the cluster by every accepted spelling of its label, not one exact string", async () => {
    fixture.keys = [{ question_id: "q1", raw_model_response: approvedCatalogEvidence() }];
    fixture.questions = [catalogQuestion("q1")];
    await fetchCatalogQuestionPool({ skillId: catalogSkillId });
    expect(fixture.calls).toContainEqual(["in", "topic_cluster", ["Algebra"]]);
    expect(fixture.calls.some((call) => call[0] === "eq" && call[1] === "topic_cluster")).toBe(
      false
    );
  });

  it("serves a later-batch approval named by stable_question_id and sealed only by payload", async () => {
    const { question_id, ...evidence } = approvedCatalogEvidence();
    const { pilot_row_sha256: _p, ...tags } = evidence.approved_tags;
    void _p;
    fixture.keys = [
      {
        question_id: "q1",
        raw_model_response: { ...evidence, stable_question_id: question_id, approved_tags: tags },
      },
    ];
    fixture.questions = [catalogQuestion("q1")];
    expect(await fetchCatalogQuestionPool({ skillId: catalogSkillId })).toHaveLength(1);
  });

  it("paginates private key metadata without truncating a pool at the API default", async () => {
    fixture.keys = Array.from({ length: 501 }, (_, index) => ({
      question_id: `q${index}`,
      raw_model_response: approvedCatalogEvidence(`source${index}`, false),
    }));
    expect(await fetchCatalogQuestionPool({ skillId: catalogSkillId })).toEqual([]);
    expect(fixture.calls).toContainEqual(["range", 0, 499]);
    expect(fixture.calls).toContainEqual(["range", 500, 999]);
  });

  it("surfaces read failure and rejects unapproved scope before a database read", async () => {
    await expect(fetchCatalogQuestionPool({ skillId: "ma-00" })).rejects.toThrow();
    expect(fixture.calls).toEqual([]);
    fixture.error = true;
    await expect(fetchCatalogQuestionPool({ skillId: catalogSkillId })).rejects.toThrow(
      /could not be loaded/
    );
  });
});
