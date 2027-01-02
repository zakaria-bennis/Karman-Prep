// What an exam learns from its sittings: only those really taken count, and nothing moves before a question has
// 50 real answers. Invented questions and students, from the engine's own simulator.
import { beforeEach, describe, expect, it, vi } from "vitest";
import { memorySupabase } from "@/test/memory-supabase";
import { mle } from "@/lib/sat-engine/irt";
import { paramsOf, type EngineItem } from "@/lib/sat-engine/params";
import { sectionScaleScore } from "@/lib/sat-engine/scale";
import { answer, normal, rng, syntheticPool } from "@/lib/sat-engine/simulate";

const m = vi.hoisted(() => ({ client: null as unknown, items: [] as unknown[] }));
vi.mock("server-only", () => ({}));
vi.mock("@/lib/supabase/server", () => ({ createAdminClient: () => m.client }));
vi.mock("./store", () => ({ skill72Tags: async () => new Map() }));
vi.mock("./questions", () => ({
  loadExamQuestions: async (ids: string[]) =>
    new Map(
      (m.items as EngineItem[]).filter((i) => ids.includes(i.id)).map((i) => [i.id, { engine: i }])
    ),
}));

import { LEARNING_ON_HOLD } from "./learning-hold";
import { PLACEMENT_FORM } from "./placement";
import { MIN_SITTINGS, learnFrom, recalibrateForm, takenSittings } from "./calibration";

/** An invented form: four modules, two trial questions in each, true values unlike the first guess. */
const pool = syntheticPool({ seed: 7, perSkill: 6, truthNoise: 0.5 });
const pick = (section: "reading" | "math", from: number, n: number) =>
  pool.items
    .filter((i) => i.section === section)
    .sort((a, b) => (a.id < b.id ? -1 : 1))
    .filter((_, i) => i % 2 === 0)
    .slice(from, from + n);
const form = [
  { module: "rw1", items: pick("reading", 0, 27) },
  { module: "rw2", items: pick("reading", 27, 27) },
  { module: "m1", items: pick("math", 0, 22) },
  { module: "m2", items: pick("math", 22, 22) },
];
const items = form.flatMap((f) => f.items);

/** How far through a sitting goes: every module, none (handed in blank), or the first only. */
type Kind = "taken" | "blank" | "left";
const sitting = (id: string, theta: number, seed: number, kind: Kind) => {
  const random = rng(seed);
  return form.flatMap(({ module, items: list }, part) =>
    list.map((item, i) => {
      const answered = kind === "taken" || (kind === "left" && part === 0);
      const right = answered && answer(random, pool.truth.get(item.id)!, theta);
      return {
        sitting_id: id,
        question_id: item.id,
        module,
        position: i,
        answer: answered ? (right ? "right" : "wrong") : null,
        is_correct: right,
        trial: i < 2,
      };
    })
  );
};
const group = (count: number, seed: number, kind: Kind = "taken") => {
  const random = rng(seed);
  return Array.from({ length: count }, (_, i) =>
    sitting(`${kind}-${seed}-${i}`, normal(random), seed * 1000 + i, kind)
  ).flat();
};

/** The largest and the average change in a total score, for the same answers, once the form has learned. */
function moved(rows: ReturnType<typeof group>) {
  const learned = learnFrom(
    items,
    rows.map((r) => ({
      person: r.sitting_id,
      item: r.question_id,
      correct: r.is_correct,
      trial: r.trial,
    }))
  );
  const after = items.map((i) => {
    const got = learned.items.get(i.id)!;
    return { ...i, calibrated: { params: got.params, responses: got.responses } };
  });
  const total = (list: readonly EngineItem[], own: ReturnType<typeof group>) =>
    (["reading", "math"] as const).reduce((sum, section) => {
      const counted = own.filter((r) => !r.trial);
      const byId = new Map(list.map((i) => [i.id, i]));
      const { theta } = mle(
        counted
          .filter((r) => byId.get(r.question_id)!.section === section)
          .map((r) => ({ item: paramsOf(byId.get(r.question_id)!), correct: r.is_correct }))
      );
      return sum + sectionScaleScore(section, theta);
    }, 0);
  const changes = Array.from({ length: 60 }, (_, i) => {
    const own = sitting("me", -2 + i / 15, 90_000 + i, "taken");
    return total(after, own) - total(items, own);
  });
  const size = changes.map(Math.abs);
  return { most: Math.max(...size), average: size.reduce((a, b) => a + b, 0) / size.length };
}

// they work through hundreds of sittings: 3 to 5 seconds alone, more on a busy computer
vi.setConfig({ testTimeout: 30_000 });

describe("which sittings teach an exam its questions", () => {
  it("leaves out one handed in blank and one left after a module", () => {
    const rows = [...group(2, 1), ...group(1, 2, "blank"), ...group(1, 3, "left")];
    expect([...takenSittings(rows)]).toEqual(["taken-1-0", "taken-1-1"]);
  });

  it("keeps one with some questions skipped, and leaves out one that never reached the last module", () => {
    const some = group(1, 4).map((r) => (r.position % 4 === 0 ? { ...r, answer: null } : r));
    expect(takenSittings(some).size).toBe(1);
    expect(takenSittings(group(1, 4).filter((r) => r.module !== "m2")).size).toBe(0);
    expect(takenSittings([]).size).toBe(0);
  });
});

describe("a form that has just been finished again", () => {
  const table = (rows: ReturnType<typeof group>, form = 1) => {
    const ids = [...new Set(rows.map((r) => r.sitting_id))];
    const db = memorySupabase({
      exam_sittings: ids.map((id) => ({ id, form, completed_at: "2026-12-20T12:00:00Z" })),
      exam_responses: rows,
      quiz_questions: items.map((i) => ({ id: i.id })),
    });
    m.client = db.client;
    m.items = items;
    return () => db.tables.quiz_questions.filter((q) => q.calib_difficulty != null).length;
  };
  beforeEach(() => (m.client = null));

  it("learns nothing from blank and abandoned sittings, however many there are", async () => {
    const learned = table([
      ...group(MIN_SITTINGS - 1, 5),
      ...group(6, 6, "blank"),
      ...group(6, 7, "left"),
    ]);
    expect(await recalibrateForm(1)).toEqual({ sittings: MIN_SITTINGS - 1, updated: 0 });
    expect(learned()).toBe(0);
  });

  it("a question only some of them were given waits for its own fifty answers", async () => {
    const few = form[3].items[5].id;
    const all = group(MIN_SITTINGS + 10, 5);
    const later = new Set(
      [...new Set(all.map((r) => r.sitting_id))].slice(0, 11) // 49 of 60 were given it
    );
    const rows = all.filter((r) => r.question_id !== few || !later.has(r.sitting_id));
    const learned = table(rows);
    expect(await recalibrateForm(1)).toEqual({
      sittings: MIN_SITTINGS + 10,
      updated: items.length - 1,
    });
    expect(learned()).toBe(items.length - 1);
  });

  it("learns from the fiftieth one really taken, and from the taken ones alone", async () => {
    expect(MIN_SITTINGS).toBe(50);
    const learned = table([...group(MIN_SITTINGS, 5), ...group(3, 6, "blank")]);
    expect(await recalibrateForm(1)).toEqual({ sittings: MIN_SITTINGS, updated: items.length });
    expect(learned()).toBe(items.length);
  });
});

describe("the placement exam, on hold (founder, 2026-12-30)", () => {
  const many = group(MIN_SITTINGS + 20, 5);
  const setUp = () => {
    const db = memorySupabase({
      exam_sittings: [...new Set(many.map((r) => r.sitting_id))].map((id) => ({
        id,
        form: PLACEMENT_FORM,
        completed_at: "2026-12-30T12:00:00Z",
      })),
      exam_responses: many,
      quiz_questions: items.map((i) => ({ id: i.id })),
    });
    m.client = db.client;
    m.items = items;
    return {
      learned: () => db.tables.quiz_questions.filter((q) => q.calib_difficulty != null).length,
      answers: () => db.tables.exam_responses.length,
    };
  };

  it("learns nothing however many sat it, and every answer is still kept", async () => {
    const db = setUp();
    expect(await recalibrateForm(PLACEMENT_FORM)).toEqual({ sittings: 0, updated: 0 });
    expect(db.learned()).toBe(0);
    expect(db.answers()).toBe(many.length);
  });

  it("off the list, it learns from all of them at once", async () => {
    const db = setUp();
    const list = LEARNING_ON_HOLD as number[];
    const held = list.splice(0);
    try {
      expect(await recalibrateForm(PLACEMENT_FORM)).toEqual({
        sittings: MIN_SITTINGS + 20,
        updated: items.length,
      });
      expect(db.learned()).toBe(items.length);
    } finally {
      list.push(...held);
    }
  });
});

describe("how far learning may move a score", () => {
  /** The most any of sixty students' totals moves, over several groups of students. */
  const most = (make: (seed: number) => ReturnType<typeof group>) =>
    Math.max(...Array.from({ length: 6 }, (_, i) => moved(make(20 + i)).most));

  it("adjustments saved from fewer than fifty answers are not used", () => {
    expect(moved(group(5, 20)).most).toBe(0);
    expect(moved(group(MIN_SITTINGS - 1, 20)).most).toBe(0);
    const saved = { params: { a: 1, b: 3, c: 0.1 }, responses: MIN_SITTINGS - 1 };
    expect(paramsOf({ ...items[0], calibrated: saved })).toEqual(paramsOf(items[0]));
    expect(
      paramsOf({ ...items[0], calibrated: { ...saved, responses: MIN_SITTINGS } }).b
    ).toBeGreaterThan(paramsOf(items[0]).b);
  }, 60_000);

  it("fifty sittings: three rounding steps at most", () => {
    const m = most((seed) => group(MIN_SITTINGS, seed));
    expect(m).toBeGreaterThan(0);
    expect(m).toBeLessThanOrEqual(30);
  }, 60_000);

  // why they are left out: blank sittings move the score of the very same answers
  it("fifty sittings really taken move a score far less than fifty blank ones would", () => {
    const real = moved(group(50, 20)).average;
    expect(moved(group(50, 20, "blank")).average).toBeGreaterThan(2 * real);
  }, 60_000);
});
