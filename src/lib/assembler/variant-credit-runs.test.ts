import { beforeEach, describe, expect, it, vi } from "vitest";

/**
 * 376 H1: grading an answer and finishing a run never read the database to file credit. A real
 * question is filed by the stored map; a variant by the real question its run kept when it was
 * built (RunForm.sources). Every database call here fails the test. Invented question text.
 */
const m = vi.hoisted(() => ({
  dbCalls: 0,
  run: null as unknown,
  saved: [] as unknown[],
  levels: [] as Map<string, unknown>[],
}));

vi.mock("server-only", () => ({}));
vi.mock("@/lib/supabase/server", () => ({
  createAdminClient: () => {
    m.dbCalls++;
    throw new Error("no database call is expected");
  },
}));
vi.mock("./run-store", () => ({
  getOwnedRun: async () => m.run,
  getRunToAnswer: async () => ({
    run: m.run,
    responses: [...m.saved],
    levels: new Map(),
    pace: [0, 0, 0],
    seen: new Map(),
  }),
  loadResponses: async () => [...m.saved],
  insertResponses: async (_id: string, rows: unknown[]) => void m.saved.push(...rows),
  insertResponsesReturning: async (_id: string, rows: unknown[]) => (m.saved.push(...rows), rows),
  updateRun: async () => undefined,
  tokensForRun: async () => 0,
  answeredInRuns: async () => new Map(),
  dailyTenDays: async () => [],
  findOpenRun: async () => null,
  findRunByKey: async () => null,
  insertRun: async () => null,
  latestRunOfKind: async () => null,
}));
vi.mock("@/lib/levels/server", () => ({
  loadStoredLevels: async () => new Map(),
  saveLevels: async (_c: string, changed: Map<string, unknown>) => void m.levels.push(changed),
  skillStateOf: () => undefined,
}));
vi.mock("@/lib/quiz/points", () => ({ awardForAnswer: async () => 10 }));
vi.mock("./plan-gate", () => ({
  assertQuestionsLeft: async () => ({ questionsLeft: null, questionLimit: null, maxDifficulty: 7 }),
  assertNotProOnly: () => undefined,
}));
vi.mock("./bank", () => ({ questionFamily: () => "text:x" }));
vi.mock("@/lib/play/server/play-runs", () => ({
  nextEndless: () => null,
  playOver: () => false,
}));
vi.mock("@/lib/play/server/plan-play", () => ({ planPlay: async () => undefined }));
// the run's claim and its result are written to the run row; nothing else is read or written
vi.mock("./finish-claim", async (actual) => ({
  ...(await actual<typeof import("./finish-claim")>()),
  claimFinish: async (_r: string, _s: string, plan: unknown) => ({
    token: "t",
    plan,
  }),
  completeFinish: async () => true,
}));
vi.mock("@/lib/play/server/generated", () => ({ topUpEndless: async (r: unknown) => r }));
vi.mock("@/lib/play/server/reviews", () => ({
  pickReviews: async () => [],
  saveReviewRows: async () => undefined,
}));
vi.mock("./time-trial-run", () => ({ finishTimeTrial: async (r: unknown) => r }));
vi.mock("./diagnostic-record", () => ({
  nextDiagnosticRun: async () => null,
  recordDiagnosticResult: async () => undefined,
}));
vi.mock("./mastery-by-skill", () => ({ masteryBySkill: async () => new Map() }));

import map from "@/data/curriculum/sub-skill-map.json";
import { fallbackSubSkill, getSubSkill } from "@/lib/subskills/taxonomy";
import {
  approvedCatalogEvidence,
  catalogQuestion,
  catalogSkillId,
} from "../../../tests/fixtures/approved-catalog";
import { buildCatalogDeliverySnapshot } from "@/lib/catalog-practice/delivery-contract";
import { catalogQuestionPayloadHash } from "@/lib/question-bank/catalog-question-scope";
import type { QuizQuestionWithChoices } from "@/types/quiz";
import { answerQuestion } from "./runs";

/** A real question of the fixture's skill, filed in a sub-skill that is not the catch-all. */
function filedReal() {
  for (const [sub, list] of Object.entries(map.subSkills as Record<string, string>)) {
    if (!list || getSubSkill(sub)?.skillId !== catalogSkillId) continue;
    if (fallbackSubSkill(catalogSkillId) === sub) continue;
    return { id: `${list.split(" ")[0]}-4000-8000-000000000000`, sub };
  }
  throw new Error("no filed question in the map");
}
/** A real question filed in a non-catch-all sub-skill of another catalog skill than the fixture's. */
function filedElsewhere() {
  for (const [sub, list] of Object.entries(map.subSkills as Record<string, string>)) {
    const skillId = getSubSkill(sub)?.skillId;
    if (!list || !skillId || skillId === catalogSkillId || fallbackSubSkill(skillId) === sub)
      continue;
    return { id: `${list.split(" ")[0]}-4000-8000-000000000000`, sub, skillId };
  }
  throw new Error("no filed question in the map");
}
const VARIANT = "ffffffff-0000-4000-8000-000000000001";
const RUN = "00000000-0000-4000-8000-00000000aaaa";

function snapshotOf(id: string) {
  const question = {
    ...catalogQuestion(id),
    question_text: "Invented question: what is 2 plus 3?",
  } as unknown as QuizQuestionWithChoices;
  const evidence = approvedCatalogEvidence(`stable-${id}`);
  evidence.approved_tags.question_payload_sha256 = catalogQuestionPayloadHash(question);
  return buildCatalogDeliverySnapshot(question, evidence);
}

beforeEach(() => {
  m.dbCalls = 0;
  m.saved = [];
  m.levels = [];
});

function quizRun(ids: string[], sources: Record<string, string>, snapshots: unknown[]) {
  return {
    id: RUN,
    studentId: "dev_seed_invented",
    kind: "diagnostic",
    runKey: "diagnostic:invented",
    scope: "algebra",
    form: {
      title: "Invented quiz",
      grading: "instant",
      sections: [
        { key: "main", title: "Invented", subject: "math", seconds: null, questionIds: ids },
      ],
      sources,
    },
    snapshots,
    sequence: ids,
    startedAt: "2026-12-03T10:00:00Z",
    completedAt: null,
    result: null,
  };
}

describe("grading and finishing a run file credit without a read", () => {
  it("a variant under another catalog skill: its row keeps its own, its level the real one's", async () => {
    const real = filedElsewhere();
    // the variant's own snapshot is bound to the fixture's catalog skill, not its real question's
    const snap = snapshotOf(VARIANT);
    expect(snap.binding.catalogSkillId).not.toBe(real.skillId);
    m.run = quizRun([VARIANT], { [VARIANT]: real.id }, [snap]);
    await answerQuestion("dev_seed_invented", {
      runId: RUN,
      questionId: VARIANT,
      answer: snap.answer.correctAnswer,
      usedHint: false,
      seconds: 20,
    });
    expect(m.dbCalls).toBe(0);
    // the row says where the question lives (the mistake review loads it from there); the level
    // sits where the real question's answer would
    expect((m.saved[0] as { skillId: string }).skillId).toBe(snap.binding.catalogSkillId);
    expect([...m.levels[0].keys()]).toEqual([real.sub]);
  });

  it("a real question and a variant both count in the real question's sub-skill", async () => {
    const real = filedReal();
    const snapshots = [snapshotOf(real.id), snapshotOf(VARIANT)];
    m.run = {
      id: RUN,
      studentId: "dev_seed_invented",
      kind: "diagnostic",
      runKey: "diagnostic:invented",
      scope: "algebra",
      form: {
        title: "Invented quiz",
        grading: "instant",
        sections: [
          {
            key: "main",
            title: "Invented",
            subject: "math",
            seconds: null,
            questionIds: [real.id, VARIANT],
          },
        ],
        sources: { [VARIANT]: real.id },
      },
      snapshots,
      sequence: [real.id, VARIANT],
      startedAt: "2026-12-03T10:00:00Z",
      completedAt: null,
      result: null,
    };
    for (const snap of snapshots)
      await answerQuestion("dev_seed_invented", {
        runId: RUN,
        questionId: snap.binding.questionId,
        answer: snap.answer.correctAnswer,
        usedHint: false,
        seconds: 20,
      });
    // each answer moved its level, finishRun saved them again, and nothing read the database
    expect(m.dbCalls).toBe(0);
    expect(m.levels.map((l) => [...l.keys()])).toEqual([[real.sub], [real.sub], [real.sub]]);
  });
});
