// What a teacher sees of an assignment, question by question: the set that finished it and nothing
// else a student did, only this class's students, and never a full-length test's questions.
import { beforeEach, describe, expect, it, vi } from "vitest";

vi.mock("server-only", () => ({}));
type Row = Record<string, unknown>;
const tables: Record<string, Row[]> = {};
function query(table: string) {
  let rows = [...(tables[table] ?? [])];
  const q: Record<string, unknown> = {};
  for (const m of ["select", "order"]) q[m] = () => q;
  q.eq = (c: string, v: unknown) => ((rows = rows.filter((r) => r[c] === v)), q);
  q.in = (c: string, vs: unknown[]) => ((rows = rows.filter((r) => vs.includes(r[c]))), q);
  q.gte = (c: string, v: string) => ((rows = rows.filter((r) => String(r[c] ?? "") >= v)), q);
  // the one .or() asked: finished since the assignment, or still open
  q.or = (said: string) => {
    const since = said.match(/completed_at\.gte\.([^,]+)/)![1];
    rows = rows.filter((r) => r.completed_at === null || String(r.completed_at) >= since);
    return q;
  };
  q.range = (from: number, to: number) => ((rows = rows.slice(from, to + 1)), q);
  q.then = (ok: (v: unknown) => unknown) => Promise.resolve({ data: rows, error: null }).then(ok);
  return q;
}
vi.mock("@/lib/school/db", () => ({ untypedAdmin: () => ({ from: query }) }));
vi.mock("@/lib/bank/skills72-read", () => ({ loadSkill72OfQuestions: async () => new Map() }));

const { loadReview, loadTestReview } = await import("./review");
type Student = Parameters<typeof loadReview>[1][number];

const student = (n: number) => ({ seatId: `seat-${n}`, userId: `u${n}` }) as unknown as Student;
const work = {
  id: "a1",
  class_id: "c1",
  kind: "skill_practice" as const,
  target_id: "m-linear-functions",
  title: "Practice: Linear functions",
  due_on: "2026-12-10",
  created_at: "2026-12-01T00:00:00Z",
};
const copy = (id: string) => ({
  student: {
    id,
    subject: "math",
    question_type: "multiple_choice",
    question_text: `What is ${id}?`,
    answer_choices: ["A", "B", "C", "D"].map((letter) => ({ letter, choice_text: letter })),
  },
  answer: { correctAnswer: "B" },
  review: { explanation_text: "Because." },
});
const run = (
  id: string,
  student_id: string,
  at: string | null,
  answers: string,
  over: Row = {}
) => ({
  id,
  student_id,
  kind: "practice-set",
  scope: "set72:m-linear-functions",
  completed_at: at,
  snapshots: [copy("q1"), copy("q2")],
  quiz_run_responses: [...answers].map((letter, i) => ({
    question_id: `q${i + 1}`,
    student_answer: letter,
    is_correct: letter === "B",
    ordinal: i,
  })),
  ...over,
});

beforeEach(() => {
  for (const k of Object.keys(tables)) delete tables[k];
  tables.users = [1, 2, 3, 4, 9].map((n) => ({ id: `u${n}`, clerk_id: `k${n}` }));
});

describe("what a class missed on its homework", () => {
  it("counts the first set finished after it was assigned, and who picked what", async () => {
    tables.quiz_runs = [
      run("before", "k1", "2026-11-20T00:00:00Z", "AA"),
      run("first", "k1", "2026-12-02T00:00:00Z", "AB"),
      run("again", "k1", "2026-12-03T00:00:00Z", "BB"),
      run("other", "k2", "2026-12-02T00:00:00Z", "DC"),
      run("open", "k3", null, ""),
      run("ready", "k4", null, ""),
    ];
    // one answer in; the other set was only made ready, and its student has not pressed Start
    tables.quiz_run_responses = [{ id: "r1", run_id: "open" }];
    const got = await loadReview(work, [1, 2, 3, 4].map(student));
    expect(got.students.map((s) => [s.seatId, s.right])).toEqual([
      ["seat-1", 1],
      ["seat-2", 0],
    ]);
    // the most missed first, with the choice each student picked counted from 0
    expect(got.questions.map((q) => [q.id, q.asked, q.missed.length])).toEqual([
      ["q1", 2, 2],
      ["q2", 2, 1],
    ]);
    expect(got.questions[0].missed.map((m) => [m.seatId, m.picked])).toEqual([
      ["seat-1", 0],
      ["seat-2", 3],
    ]);
    expect(got.started).toEqual(["seat-3"]);
  });

  it("never reads another skill's set, nor a student outside the class", async () => {
    tables.quiz_runs = [
      run("own", "k1", "2026-12-02T00:00:00Z", "AA", { scope: "set72:m-percentages" }),
      run("stranger", "k9", "2026-12-02T00:00:00Z", "AA"),
    ];
    expect(await loadReview(work, [student(1)])).toEqual({
      students: [],
      questions: [],
      started: [],
    });
  });

  it("never shows a full-length test's questions", async () => {
    const test = { ...work, kind: "full_length_test" as const, target_id: null };
    tables.quiz_runs = [run("first", "k1", "2026-12-02T00:00:00Z", "AA")];
    expect((await loadReview(test, [student(1)])).questions).toEqual([]);
    tables.exam_sittings = [];
    expect(await loadTestReview(test, [student(1)])).toEqual({ students: [], domains: [] });
  });
});
