// An exam on hold is scored without what its questions learned; every other exam with it (founder, 2026-12-30).
// Through the grading a sitting goes through. Invented questions.
import { beforeEach, describe, expect, it, vi } from "vitest";
import type { EngineItem } from "@/lib/sat-engine/params";

const m = vi.hoisted(() => ({ rows: [] as unknown[] }));
vi.mock("./store", () => ({
  readResponses: async () => m.rows,
  writeResponses: async () => undefined,
  writeMarks: async () => undefined,
  skill72Tags: async () => new Map(),
}));
vi.mock("@/lib/assembler/run-view", () => ({ gradeAgainst: (a: string) => a === "right" }));

import { gradeModule, gradedAnswers } from "./grading";
import { LEARNING_ON_HOLD, learningOnHold, scoredAs } from "./learning-hold";
import { PLACEMENT_FORM } from "./placement";
import type { ModuleKey, SittingPlan } from "./plan";
import type { ExamQuestion } from "./questions";
import { buildResult, chooseRoute } from "./result";
import type { SittingRecord } from "./store";

const SIZE: Record<ModuleKey, number> = { rw1: 27, rw2: 27, m1: 22, m2: 22 };
const KEYS = Object.keys(SIZE) as ModuleKey[];
const idsOf = (key: ModuleKey) => Array.from({ length: SIZE[key] }, (_, i) => `${key}-${i}`);

/** Every question, with values learned from `responses` answers, or with none. */
const questions = (responses: number) =>
  new Map(
    KEYS.flatMap((key) =>
      idsOf(key).map((id, i) => {
        const engine: EngineItem = {
          id,
          section: key.startsWith("rw") ? "reading" : "math",
          domainId: "algebra",
          skillId: "s",
          difficulty: 1 + (i % 7),
          format: "multiple-choice",
          family: id,
          ...(responses ? { calibrated: { params: { a: 1, b: 2.5, c: 0.3 }, responses } } : {}),
        };
        return [id, { snapshot: {}, engine } as unknown as ExamQuestion] as const;
      })
    )
  );

const plan = {
  modules: KEYS.map((key) => ({ key, kind: "module1", questionIds: idsOf(key), trialIds: [] })),
} as unknown as SittingPlan;
const sittingOf = (form: number) => ({ id: "s", form, plan }) as unknown as SittingRecord;

/** The route after Module 1 and the scores of the same answers on this exam. */
async function graded(form: number, responses: number) {
  const read = async () => questions(responses);
  const answers = await gradedAnswers(sittingOf(form), plan, KEYS, read);
  const { reading, math, total } = buildResult({
    form,
    answers,
    routes: { reading: "harder", math: "harder" },
    minutes: { rw1: 32, rw2: 32, m1: 35, m2: 35 },
    previousTotal: null,
    others: [],
    completedAt: new Date(0),
    now: new Date(0),
    norms: new Map(),
  });
  const first = answers.filter((a) => a.module === "m1");
  return { reading, math, total, route: chooseRoute("math", first), items: answers };
}

beforeEach(() => {
  m.rows = KEYS.flatMap((module) =>
    idsOf(module).map((question_id, i) => ({
      module,
      question_id,
      answer: i % 3 ? "right" : "wrong",
      is_correct: i % 3 > 0,
      seconds: 60,
    }))
  );
});

describe("learning on hold", () => {
  it("holds the placement exam and no other", () => {
    expect(LEARNING_ON_HOLD).toEqual([PLACEMENT_FORM]);
    for (let form = 1; form <= 20; form++) expect(learningOnHold(form)).toBe(false);
  });

  it("the placement exam scores as if its questions had learned nothing", async () => {
    expect(await graded(PLACEMENT_FORM, 500)).toEqual(await graded(PLACEMENT_FORM, 0));
  });

  it("each of the twenty is scored with what its questions learned, from the fiftieth answer", async () => {
    for (const form of [1, 20]) {
      const own = await graded(form, 0);
      expect((await graded(form, 50)).total).not.toBe(own.total);
      expect((await graded(form, 49)).total).toBe(own.total);
    }
  });

  it("a module graded as it closes follows the same rule", async () => {
    const read = async () => questions(500);
    const learned = async (form: number) =>
      (await gradeModule(sittingOf(form), plan.modules[0], read)).filter((a) => a.item.calibrated)
        .length;
    expect(await learned(PLACEMENT_FORM)).toBe(0);
    expect(await learned(1)).toBe(SIZE.rw1);
  });

  it("leaves the question itself as it was", () => {
    const item = questions(500).get("m1-0")!.engine;
    expect(scoredAs(PLACEMENT_FORM, item)).toEqual(questions(0).get("m1-0")!.engine);
    expect(item.calibrated?.responses).toBe(500);
    expect(scoredAs(3, item)).toBe(item);
  });
});
