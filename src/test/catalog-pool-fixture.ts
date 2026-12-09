// A small question bank (memory-bank.ts) with one question for each way the pool reader's checks can
// leave a question out, and a few that must stay in, for the tests that the one read
// (public.catalog_pool_rows) admits exactly what the old reads admit: catalog-pool-rows.test.ts in
// memory, catalog-pool-rows.pg.test.ts on a real Postgres.
import { createHash } from "node:crypto";
import { CATALOG_SKILLS } from "@/data/curriculum/skill-catalog";
import { catalogQuestionPayloadHash } from "@/lib/question-bank/catalog-question-scope";
import { memoryBank } from "@/test/memory-bank";
import type { QuizQuestionWithChoices } from "@/types/quiz";

type Row = Record<string, unknown>;

const sha = (text: string) => createHash("sha256").update(text).digest("hex");

/** The two skills the edge cases sit in: the first math skill and the first reading one. */
export const MATH = CATALOG_SKILLS.find((skill) => skill.subject === "math")!;
export const READING = CATALOG_SKILLS.find((skill) => skill.subject !== "math")!;

/** What each special question of MATH is, by its place among the skill's questions. */
export const CASES = {
  twoKeysSameSkill: 0,
  secondKeyOtherSkill: 1,
  notPublishable: 2,
  questionIdNull: 3,
  testPool: 4,
  notInPracticePlan: 5,
  wrongCluster: 6,
  numeric: 7,
  levelSeven: 8,
  generatedEnvelope: 9,
  envelopeTwoTagLanes: 10,
  staleSeal: 11,
  draft: 12,
  stableIdOnly: 13,
} as const;

export function catalogPoolFixture() {
  const bank = memoryBank({ perSkill: 24, generatedPerSkill: 4, evidenceKb: 0.2 });
  const questions = new Map(bank.quiz_questions.map((q) => [q.id as string, q]));
  const keyOf = new Map(bank.answer_key_entries.map((k) => [k.question_id as string, k]));
  const choicesOf = (id: string) => bank.answer_choices.filter((c) => c.question_id === id);
  const tagsOf = (raw: Row): Row =>
    ((raw.evidence as Row | undefined)?.approved_tags ?? raw.approved_tags) as Row;
  const ofSkill = (skillId: string) =>
    bank.answer_key_entries
      .filter((k) => tagsOf(k.raw_model_response as Row).catalog_skill_id === skillId)
      .map((k) => k.question_id as string)
      .filter((id) => questions.get(id)!.origin !== "generated");
  const math = ofSkill(MATH.id);
  const reading = ofSkill(READING.id);
  const at = (place: number) => math[place];
  const question = (place: number) => questions.get(at(place))!;
  const evidence = (place: number) => keyOf.get(at(place))!.raw_model_response as Row;
  const reseal = (place: number) => {
    const q = question(place);
    tagsOf(evidence(place)).question_payload_sha256 = catalogQuestionPayloadHash({
      ...q,
      answer_choices: choicesOf(q.id as string),
    } as unknown as QuizQuestionWithChoices);
  };
  let extraKeys = 0;
  const addKey = (questionId: string, raw: unknown) =>
    bank.answer_key_entries.push({
      id: `ee000000-0000-4000-8000-${String(++extraKeys).padStart(12, "0")}`,
      question_id: questionId,
      raw_model_response: raw,
    });

  // two answer key rows of the same skill: ambiguous, never admitted
  addKey(at(CASES.twoKeysSameSkill), structuredClone(evidence(CASES.twoKeysSameSkill)));
  // a second row of another skill: its evidence is ambiguous (two key rows), the question is read
  addKey(at(CASES.secondKeyOtherSkill), structuredClone(keyOf.get(reading[0])!.raw_model_response));
  evidence(CASES.notPublishable).student_publication_allowed = false;
  // a JSON null is not an absent key: [null, stable id] disagree, so the evidence differs
  evidence(CASES.questionIdNull).question_id = null;
  question(CASES.testPool).pool = "test";
  question(CASES.notInPracticePlan).practice_plan = false;
  question(CASES.wrongCluster).topic_cluster = "Not a cluster of this domain";
  // a numeric entry question with its reviewed answers
  {
    const q = question(CASES.numeric);
    Object.assign(q, {
      answer_format: "numeric_entry",
      correct_answer: "12",
      source_section: "math",
    });
    bank.answer_choices = bank.answer_choices.filter((c) => c.question_id !== q.id);
    evidence(CASES.numeric).numeric_answer_set = {
      version: 1,
      answers: ["12", "36"],
      question_text_sha256: sha(q.question_text as string),
      raw_question_text_sha256: sha(q.question_text as string),
      source_version: q.source_version,
      source_section: "math",
      source_module: q.source_module,
      source_question_number: q.source_question_number,
      source_occurrence: q.source_occurrence,
      answer_key_artifact_sha256: "e".repeat(64),
      independent_review_sha256s: ["1".repeat(64), "2".repeat(64)],
      rationale: "Both reviewers solved it the same way.",
    };
    reseal(CASES.numeric);
  }
  question(CASES.levelSeven).difficulty_level = 7;
  // the generated-key envelope, with the reviewer's other material beside what the check reads
  {
    const raw = keyOf.get(at(CASES.generatedEnvelope))!;
    raw.raw_model_response = {
      kind: "independently_confirmed_generated",
      generated_key_artifact_sha256: "f".repeat(64),
      reviewer: { model: "reviewer", notes: "x".repeat(300) },
      evidence: { ...(raw.raw_model_response as Row), transcript: "y".repeat(300) },
    };
  }
  // an envelope with tags in both lanes is ambiguous
  {
    const raw = keyOf.get(at(CASES.envelopeTwoTagLanes))!;
    const inner = raw.raw_model_response as Row;
    raw.raw_model_response = {
      kind: "independently_confirmed_generated",
      approved_tags: inner.approved_tags,
      evidence: inner,
    };
  }
  question(CASES.staleSeal).question_text = "Changed after review.";
  question(CASES.draft).publish_status = "draft";
  // a key that names the question by its stable id alone (no question_id key at all)
  delete evidence(CASES.stableIdOnly).question_id;
  evidence(CASES.stableIdOnly).stable_question_id = tagsOf(
    evidence(CASES.stableIdOnly)
  ).stable_question_id;
  question(CASES.stableIdOnly).difficulty_level = 3;
  reseal(CASES.stableIdOnly);
  // columns the one read leaves out, so the test sees the seal and checks never needed them
  for (const q of bank.quiz_questions)
    Object.assign(q, {
      grader_votes: [{ grader: "a", vote: "keep" }],
      figure_quality: null,
      explanation_v2: { steps: ["one", "two"] },
    });
  return { tables: bank as unknown as Record<string, Row[]>, math, reading };
}
