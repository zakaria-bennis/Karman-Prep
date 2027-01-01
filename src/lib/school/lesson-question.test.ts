// The question a teacher can open for the lesson: from the class's own homework first, a mistake said
// to be shared only when it is, and what the board gets never says who missed it.
import { beforeEach, describe, expect, it, vi } from "vitest";
import type { ReviewQuestion } from "./review";
import type { ClassAssignment, ClassView } from "./roster";

vi.mock("server-only", () => ({}));
vi.mock("@/lib/supabase/server", () => ({ createAdminClient: () => ({}) }));
const read: Record<string, ReviewQuestion[]> = {};
const loadReview = vi.fn(async (a: { id: string }, done: unknown[]) => ({
  questions: read[a.id] ?? [],
  done,
}));
vi.mock("./review", () => ({ loadReview }));
const snap = (id: string, choices = 4) => ({
  student: {
    id,
    subject: "math",
    question_type: choices ? "multiple_choice" : "grid_in",
    question_text: `What is ${id}?`,
    answer_choices: ["A", "B", "C", "D"]
      .slice(0, choices)
      .map((letter) => ({ letter, choice_text: letter })),
  },
  answer: { correctAnswer: choices ? "B" : "4" },
  review: { explanation_text: "Because." },
});
const pool72 = vi.fn();
vi.mock("@/lib/play/server/pool72", () => ({ pool72 }));
const loadAdmittedByIds = vi.fn();
vi.mock("@/lib/assembler/bank", () => ({ loadAdmittedByIds }));

const { questionForBoard, questionFromBank, questionFromHomework } =
  await import("./lesson-question");

const NOW = new Date("2026-12-18T18:00:00Z");
const LINEAR = "m-linear-functions";
const NAME = "Linear functions";
const missedBy = (id: string, ...picks: number[]) =>
  ({
    id,
    math: true,
    skill: NAME,
    asked: 9,
    missed: picks.map((picked, i) => ({ seatId: `seat-${i}`, picked, given: "ABCD"[picked] })),
  }) as unknown as ReviewQuestion;
const work = (id: string, over: Partial<ClassAssignment> = {}) =>
  ({
    id,
    kind: "skill_practice",
    target_id: LINEAR,
    created_at: "2026-12-14T00:00:00Z",
    done: 9,
    of: 9,
    ...over,
  }) as ClassAssignment;
const view = (...assignments: ClassAssignment[]) =>
  ({
    cls: { id: "c1" },
    students: [
      { seatId: "seat-0", userId: "u0", done: { a1: "x", a2: "x" } },
      { seatId: "seat-1", userId: "u1", done: {} },
    ],
    assignments,
  }) as unknown as ClassView;
const ask = (v: ClassView) => questionFromHomework(v, LINEAR, NAME, NOW);

beforeEach(() => {
  for (const k of Object.keys(read)) delete read[k];
  vi.clearAllMocks();
});

describe("a question from the class's homework", () => {
  it("is the most missed, and of two missed by as many the one missed the same way", async () => {
    read.a1 = [missedBy("q1", 0, 0, 2, 3), missedBy("q2", 2, 2, 2, 0), missedBy("q3", 2, 2, 2)];
    expect(await ask(view(work("a1")))).toMatchObject({
      question: { id: "q2" },
      assignmentId: "a1",
      same: { picked: 2, count: 3 },
    });
  });

  it("is a typed one when that is the worst, with the answer they share", async () => {
    const typed = missedBy("typed", -1, -1, -1, -1, -1);
    typed.missed.forEach((m) => (m.given = "12 "));
    read.a1 = [missedBy("q1", 2, 2, 2, 2), typed];
    expect(await ask(view(work("a1")))).toMatchObject({
      question: { id: "typed" },
      same: { picked: -1, given: "12", count: 5 },
    });
  });

  it("says no mistake is shared when none is", async () => {
    read.a1 = [missedBy("q1", 0, 2, 3)];
    expect(await ask(view(work("a1")))).toMatchObject({ question: { id: "q1" }, same: null });
  });

  it("is not one that only two missed", async () => {
    read.a1 = [missedBy("q1", 2, 2)];
    expect(await ask(view(work("a1")))).toBeNull();
  });

  it("reads only recent homework on this skill that three have done", async () => {
    const found = await ask(
      view(
        work("old", { created_at: "2026-12-01T00:00:00Z" }),
        work("few", { done: 2 }),
        work("other", { target_id: "m-slope-and-rate-of-change" }),
        work("test", { kind: "full_length_test", target_id: null })
      )
    );
    expect(found).toBeNull();
    expect(loadReview).not.toHaveBeenCalled();
  });

  it("reads the answers of those who finished it only", async () => {
    read.a1 = [missedBy("q1", 2, 2, 2)];
    await ask(view(work("a1")));
    expect(loadReview.mock.calls[0][1]).toEqual([expect.objectContaining({ seatId: "seat-0" })]);
  });
});

describe("a question from the bank", () => {
  it("has choices before a typed answer, and nothing about students", async () => {
    pool72.mockResolvedValue({
      items: [
        { id: "typed", difficulty: 3 },
        { id: "hard", difficulty: 5 },
        { id: "mid", difficulty: 2 },
      ],
      snapshots: new Map([
        ["typed", snap("typed", 0)],
        ["hard", snap("hard")],
        ["mid", snap("mid")],
      ]),
    });
    const classId = "11111111-1111-4111-8111-111111111111";
    expect(await questionFromBank(classId, LINEAR, NOW)).toMatchObject({
      question: { id: "mid", asked: 0, missed: [] },
      assignmentId: null,
      same: null,
    });
    // the same place in the bank all week, another the next
    await questionFromBank(classId, LINEAR, new Date("2026-12-15T09:00:00Z"));
    await questionFromBank(classId, LINEAR, new Date("2026-12-23T09:00:00Z"));
    const [now, tuesday, nextWeek] = pool72.mock.calls.map((c) => c[4].from);
    expect(tuesday).toBe(now);
    expect(nextWeek).not.toBe(now);
  });

  it("is none when the bank has none", async () => {
    pool72.mockResolvedValue({ items: [], snapshots: new Map() });
    expect(await questionFromBank("11111111-1111-4111-8111-111111111111", LINEAR, NOW)).toBeNull();
  });
});

describe("a question on the board", () => {
  it("comes from this class's homework without who missed it", async () => {
    read.a1 = [missedBy("q1", 2, 2, 2)];
    const v = view(work("a1"));
    expect(await questionForBoard(v, "q1", "a1")).toMatchObject({ id: "q1", asked: 0, missed: [] });
    expect(await questionForBoard(v, "q9", "a1")).toBeNull();
    expect(await questionForBoard(v, "q1", "another-class")).toBeNull();
  });

  it("is refused when the bank does not admit it, as with an exam's", async () => {
    loadAdmittedByIds.mockResolvedValue({ snapshots: new Map() });
    expect(await questionForBoard(view(), "exam", null)).toBeNull();
    loadAdmittedByIds.mockResolvedValue({ snapshots: new Map([["ok", snap("ok")]]) });
    expect(await questionForBoard(view(), "ok", null)).toMatchObject({ id: "ok", missed: [] });
  });
});
