// An exam reads its questions through the generated-question gate. Its questions are real ones, which
// the gate always lets through, so a whole form still loads; only an admin's preview reads without it.
import { beforeEach, describe, expect, it, vi } from "vitest";

const db = vi.hoisted(() => ({ eqs: [] as unknown[][], rows: [] as Record<string, unknown>[] }));
vi.mock("server-only", () => ({}));
vi.mock("@/lib/supabase/server", () => ({
  createAdminClient: () => ({
    from: () => {
      const q: Record<string, unknown> = {};
      q.select = () => q;
      q.in = () => q;
      q.eq = (...a: unknown[]) => (db.eqs.push(a), q);
      q.then = (done: (v: unknown) => unknown) => done({ data: db.rows, error: null });
      return q;
    },
  }),
}));
vi.mock("@/lib/catalog-practice/supabase-store", () => ({
  loadCatalogQuestionEvidence: async () => new Map(),
}));
vi.mock("@/lib/catalog-practice/delivery-contract", () => ({
  buildCatalogDeliverySnapshot: (row: { id: string }) => ({
    binding: { questionId: row.id, catalogSkillId: "skill" },
    student: { id: row.id },
  }),
}));

const { loadExamQuestions, unservableIds } = await import("./questions");

/** A form's real questions (the database returns them: the gate lets every original through). */
const FORM = Array.from({ length: 27 }, (_, i) => ({
  id: `q${i + 1}`,
  origin: "original",
  subject: "math",
  answer_format: "multiple_choice",
  difficulty_level: 4,
  answer_choices: [],
}));

beforeEach(() => {
  db.eqs = [];
  db.rows = FORM;
});

describe("loadExamQuestions", () => {
  it("reads through the gate and still loads every item of an exam form", async () => {
    const got = await loadExamQuestions(FORM.map((q) => q.id));
    expect(db.eqs).toContainEqual(["servable", true]);
    expect(got.size).toBe(27);
    expect([...got.keys()]).toEqual(FORM.map((q) => q.id));
  });

  it("reads without the gate only when an admin's preview asks", async () => {
    await loadExamQuestions(["q1"], { gate: false });
    expect(db.eqs).not.toContainEqual(["servable", true]);
  });

  it("still serves a sitting a question hidden since it started, so the module keeps its size", async () => {
    await loadExamQuestions(FORM.map((q) => q.id));
    expect(db.eqs).not.toContainEqual(["is_live", true]);
  });
});

describe("unservableIds", () => {
  it("names the questions a new sitting could not be given: hidden, gone or gated", async () => {
    db.rows = FORM.slice(0, 25);
    const missing = await unservableIds(FORM.map((q) => q.id));
    expect(db.eqs).toContainEqual(["is_live", true]);
    expect(db.eqs).toContainEqual(["servable", true]);
    expect(missing).toEqual(["q26", "q27"]);
  });

  it("names none when every question is live", async () => {
    expect(await unservableIds(FORM.map((q) => q.id))).toEqual([]);
  });
});
