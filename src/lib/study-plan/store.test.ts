// What the store and its answers reader make of the account's rows, over a stand-in for the database.
import { beforeEach, describe, expect, it, vi } from "vitest";
import type { SupabaseClient } from "@supabase/supabase-js";

vi.mock("server-only", () => ({}));
vi.mock("@/lib/exams/store", () => ({ keptPaceNorms: async () => new Map() }));
vi.mock("@/lib/play/server/pool72", () => ({
  skills72Of: async (asked: { questionId: string }[]) =>
    new Map(asked.map((a) => [a.questionId, { id: a.questionId.split("|")[0] }])),
}));
import { loadPlanAnswers, type ChallengeAnswerRow, type ExamRow, type QuizRow } from "./answers";
import { loadStudyPlan, planSince, type PlanReads, type PlanRunRow } from "./store";

type Rows = Record<string, unknown[]>;
let rows: Rows;
let gone: string[];
/** An answer comes with its question. */
type Asked = { question_id?: string };
const withQuestion = (row: Asked) => {
  const asked = (rows.quiz_questions ?? []) as { id: string }[];
  const quiz_questions = asked.find((q) => q.id === row.question_id);
  return quiz_questions ? { ...row, quiz_questions } : row;
};
let writes: { table: string; how: string; value: Record<string, unknown> }[];
/** Answers every query with the table's rows, and keeps what is written. */
const db = {
  from(table: string) {
    // the bank holds every question answered, unless a test takes one out
    const held = [...(rows.quiz_run_responses ?? []), ...(rows.daily_challenge_answers ?? [])]
      .map((r) => ({ id: (r as Asked).question_id }))
      .filter((q) => !gone.includes(q.id ?? ""));
    const data = (rows[table] ?? (table === "quiz_questions" ? held : [])).map((row) => ({
      ...withQuestion(row as Asked),
    }));
    let written: unknown[] | null = null;
    const q: Record<string, unknown> = {
      maybeSingle: async () => ({ data: data[0] ?? null, error: null }),
      then: (ok: (r: unknown) => unknown) => ok({ data: written ?? data, error: null }),
    };
    for (const how of ["select", "eq", "gte", "gt", "lte", "in", "not", "order", "limit"])
      q[how] = () => q;
    for (const how of ["upsert", "update"])
      q[how] = (value: Record<string, unknown>) => {
        writes.push({ table, how, value });
        written = [value];
        return q;
      };
    return q;
  },
} as unknown as SupabaseClient;

const NOW = Date.parse("2026-12-30T18:00:00Z"); // a Wednesday
const quiz = (n: number, over: Record<string, unknown> = {}) => ({
  run_id: "r1",
  ordinal: n,
  section_key: "main",
  student_answer: "A",
  quiz_runs: { kind: "practice-set" },
  question_id: `m-circles|${n}`,
  skill_id: "",
  difficulty: 3,
  is_correct: false,
  used_hint: false,
  response_time_seconds: 80,
  answered_at: `2026-12-2${n}T18:00:00Z`,
  ...over,
});
const load = (
  own = true,
  over: Partial<Parameters<typeof loadStudyPlan>[1]> = {},
  guarantee: PlanReads["guarantee"] = null
) =>
  loadStudyPlan(
    db,
    {
      userId: "u",
      clerkId: "c",
      own,
      free: false,
      satDate: null,
      levels: {},
      scores: [],
      exams: [],
      prefs: { studyPlan: { hours: 5, days: [1, 2, 3, 4, 6] } },
      done: { dailyDone: false, challengeDone: false },
      ...over,
    },
    {
      account: Promise.resolve({
        goal_sat_score: null,
        study_plans: rows.study_plans?.[0] ?? null,
        study_plan_days: rows.study_plan_days ?? [],
        student_notes: [],
        lesson_progress: rows.lesson_progress ?? [],
      } as Awaited<PlanReads["account"]>),
      runs: Promise.resolve((rows.quiz_runs ?? []) as PlanRunRow[]),
      answers: loadPlanAnswers(db, "c", planSince(NOW), {
        quiz: Promise.resolve((rows.quiz_run_responses ?? []) as QuizRow[]),
        exam: Promise.resolve((rows.exam_responses ?? []) as ExamRow[]),
        challenge: Promise.resolve((rows.daily_challenge_answers ?? []) as ChallengeAnswerRow[]),
      }),
      guarantee,
    },
    NOW
  );

beforeEach(() => {
  rows = {};
  gone = [];
  writes = [];
});

describe("beside a school class's homework", () => {
  const tasks = async (minutes: number | null) => {
    writes = [];
    const { work } = await load(
      true,
      minutes === null ? {} : { beside: Promise.resolve(() => minutes) }
    );
    return work.filter((w) => w.from === 0).length;
  };
  it("the day's own tasks shrink, to none when the homework takes it all", async () => {
    const all = await tasks(null);
    expect(all).toBeGreaterThan(0);
    expect(await tasks(0)).toBe(all);
    expect(await tasks(120)).toBe(0);
  });
});

describe("the answers", () => {
  it("are newest first, know a changed answer, and leave out a hint", async () => {
    rows = {
      quiz_run_responses: [quiz(5), quiz(4, { is_correct: true, used_hint: true })],
      quiz_response_signals: [
        {
          run_id: "r1",
          question_id: "m-circles|5",
          active_ms: 61_000,
          first_action_ms: 9000,
          picks: [
            { choice: "B", at: 40_000 },
            { choice: "A", at: 60_000 },
          ],
          crossed: [
            { choice: "C", on: true, at: 10_000 },
            { choice: "D", on: true, at: 11_000 },
            { choice: "D", on: false, at: 12_000 },
          ],
        },
      ],
      quiz_questions: [
        { id: "m-circles|5", correct_answer: "B", difficulty_level: 3 },
        { id: "rw-main-idea|1", correct_answer: "A", difficulty_level: 6 },
      ],
      exam_responses: [
        {
          sitting_id: "s1",
          module: "rw1",
          position: 4,
          answer: "A",
          path: null,
          question_id: "rw-main-idea|1",
          is_correct: true,
          seconds: 50,
          exam_sittings: { completed_at: "2026-12-26T18:00:00Z" },
        },
      ],
    };
    const { answers, toReview } = await loadPlanAnswers(db, "c", "2026-11-01");
    expect(answers.map((a) => [a.skillId, a.ok, a.changed, a.difficulty])).toEqual([
      ["rw-main-idea", true, false, 6],
      ["m-circles", false, true, 3],
      ["m-circles", false, false, 3],
    ]);
    expect(answers.every((a) => a.expected > 0)).toBe(true);
    expect(toReview).toEqual(["m-circles"]);
    // the way to the answer, with what was crossed out in the end, and the time really worked
    expect(answers[1]).toMatchObject({
      seconds: 61,
      key: "B",
      path: { crossed: ["C"] },
      sitting: { place: 1, of: 2, timed: false },
    });
    expect(answers[0].sitting).toEqual({ id: "s1:rw1", place: 4, of: 1, timed: true });
  });

  it("know a typed answer's likely slip, and a blank", async () => {
    rows = {
      quiz_run_responses: [
        quiz(5, { student_answer: "-12", quiz_runs: { kind: "time-trial" } }),
        quiz(4, { student_answer: "" }),
      ],
      quiz_response_signals: [
        {
          run_id: "r1",
          question_id: "m-circles|5",
          active_ms: 50_000,
          first_action_ms: 1,
          // typing "12" passes through "1": not a change of mind
          picks: [
            { choice: "-", at: 1 },
            { choice: "-12", at: 2 },
          ],
          crossed: [],
        },
      ],
      quiz_questions: [
        { id: "m-circles|5", correct_answer: "12", answer_format: "numeric_entry" },
        { id: "m-circles|4", correct_answer: "3", answer_format: "numeric_entry" },
      ],
    };
    const { answers } = await loadPlanAnswers(db, "c", "2026-11-01");
    expect(answers[0]).toMatchObject({ typed: true, mistake: "sign", changed: false });
    expect(answers[0].sitting?.timed).toBe(true);
    expect(answers[1]).toMatchObject({ blank: true, ok: false });
    expect(answers[1].mistake).toBeUndefined();
  });
});

describe("answers saved in the same moment, as a time trial handed in at once", () => {
  it("are read in one order however the database gives them, the later place first", async () => {
    const at = "2026-12-29T18:00:00Z";
    const set = [0, 1, 2, 3, 4].map((n) => quiz(n, { answered_at: at, is_correct: n < 3 }));
    const places = async (given: typeof set) => {
      const { answers } = await loadPlanAnswers(db, "c", "2026-11-01", {
        quiz: Promise.resolve(given as unknown as QuizRow[]),
        exam: Promise.resolve([]),
      });
      return answers.map((a) => a.sitting?.place);
    };
    expect(await places(set)).toEqual([4, 3, 2, 1, 0]);
    expect(await places([2, 0, 4, 1, 3].map((n) => set[n]))).toEqual([4, 3, 2, 1, 0]);
  });

  it("and the read asks for it itself, for it stops at the newest thousand", async () => {
    const asked: string[] = [];
    const heard = {
      from: (table: string) => {
        const q = db.from(table) as unknown as Record<string, unknown>;
        q.order = (column: string) => (asked.push(`${table}.${column}`), q);
        return q;
      },
    } as unknown as SupabaseClient;
    rows = {};
    await loadPlanAnswers(heard, "c", "2026-11-01");
    expect(asked.filter((a) => a.startsWith("quiz_run_responses."))).toEqual([
      "quiz_run_responses.answered_at",
      "quiz_run_responses.run_id",
      "quiz_run_responses.ordinal",
    ]);
  });
});

describe("more exam answers than are looked at", () => {
  it("leave out the oldest exams, never the newest one's last module", async () => {
    const modules = ["m1", "m2", "rw1", "rw2"];
    // twelve exams of 90 answers, an exam a day
    const exam = Array.from({ length: 12 }, (_, d) =>
      modules.flatMap((module) =>
        Array.from({ length: module.startsWith("m") ? 20 : 25 }, (_, position) => ({
          sitting_id: `s${d}`,
          module,
          position,
          answer: "A",
          path: null,
          question_id: `${module.startsWith("m") ? "m-circles" : "rw-main-idea"}|1`,
          is_correct: true,
          seconds: 50,
          exam_sittings: { completed_at: `2026-12-${String(10 + d)}T18:00:00Z` },
        }))
      )
    ).flat();
    const { answers } = await loadPlanAnswers(db, "c", "2026-11-01", {
      quiz: Promise.resolve([]),
      exam: Promise.resolve(exam as unknown as ExamRow[]),
    });
    const held = (id: string) => answers.filter((a) => a.sitting?.id === id).length;
    expect(answers).toHaveLength(1000);
    for (const d of [11, 10, 5, 1]) expect(held(`s${d}:rw2`)).toBe(25);
    expect(held("s0:rw2")).toBe(0);
  });
});

describe("the plan on the account", () => {
  it("builds today once, keeps it with the week's focus, and shows both", async () => {
    const plan = await load();
    expect(plan.failed).toBeUndefined();
    const today = plan.work.filter((w) => w.from === 0);
    expect(today).toHaveLength(2);
    expect(plan.plan?.focus).toHaveLength(3);
    const kept = writes.find((w) => w.table === "study_plan_days");
    expect(kept?.value.day).toBe("2026-12-30");
    const focus = writes.find((w) => w.how === "update")?.value.focus as { week: string };
    expect(focus.week).toBe("2026-12-27");
    // the same focus is not written again
    rows = { study_plans: [{ started_on: "2026-12-30", focus }] };
    writes = [];
    await load();
    expect(writes.some((w) => w.how === "update")).toBe(false);
  });

  describe("a lesson finished just past midnight", () => {
    const day = "2026-12-29";
    const lesson = {
      id: `lesson:m-circles:${day}`,
      type: "lesson",
      skillId: "m-circles",
      why: "Something new",
      since: day,
    };
    const today = async () =>
      (await load()).work
        .filter((w) => w.from === 0)
        .map((w) => `${w.task!.type}:${w.task!.skillId}:${w.state}`);

    it("is not on the new day's list again", async () => {
      rows = { study_plan_days: [{ day, tasks: [lesson] }] };
      expect(await today()).toContain("lesson:m-circles:todo");
      const late = { ...lesson, done: true, doneOn: "2026-12-30" };
      rows = { study_plan_days: [{ day, tasks: [late] }] };
      expect((await today()).filter((t) => t.startsWith("lesson:m-circles"))).toEqual([]);
    });

    it("is ticked on the new day's list when it was the new day's own", async () => {
      rows = {
        study_plan_days: [{ day, tasks: [lesson] }],
        lesson_progress: [{ lesson_id: "m-circles", done_at: "2026-12-30T06:06:00Z" }],
      };
      expect(await today()).toContain("lesson:m-circles:done");
      // finished before midnight, it says nothing about the new day
      rows.lesson_progress = [{ lesson_id: "m-circles", done_at: "2026-12-30T05:50:00Z" }];
      expect(await today()).toContain("lesson:m-circles:todo");
    });
  });

  it("writes nothing for a parent looking on", async () => {
    expect((await load(false)).work.length).toBeGreaterThan(0);
    expect(writes).toEqual([]);
  });

  it("leaves out the Endless tasks the first version of the plan kept", async () => {
    const day = "2026-12-30";
    const old = {
      id: `endless:m-circles:${day}`,
      type: "endless",
      skillId: "m-circles",
      since: day,
    };
    rows = { study_plan_days: [{ day, tasks: [old] }] };
    const plan = await load();
    expect(plan.failed).toBeUndefined();
    expect(plan.work.filter((w) => w.from === 0)).toEqual([]);
  });

  it("calls a review done when nothing is left to put right", async () => {
    const day = "2026-12-30";
    const id = `review:m-circles:${day}`;
    const task = { id, type: "review", skillId: "m-circles", why: "A quick refresh", since: day };
    rows = { study_plan_days: [{ day, tasks: [task] }] };
    expect((await load()).work.find((w) => w.from === 0)?.state).toBe("done");
    rows.quiz_run_responses = [quiz(9)];
    expect((await load()).work.find((w) => w.from === 0)?.state).toBe("todo");
  });

  it("calls a time trial done from half its questions answered, or as it was before that rule", async () => {
    const day = "2026-12-30";
    const id = `trial:m-circles:${day}`;
    const task = { id, type: "trial", skillId: "m-circles", why: "Pick up the pace", since: day };
    const state = async (counted?: boolean) => {
      const trial = { multiplier: 1, held: false, answered: 3, counted };
      const run = { completed_at: "2026-12-30T17:00:00Z", mode: "trial", scope: "trial:skill" };
      const none = { skill: null, moved: null, tested: null };
      rows = {
        study_plan_days: [{ day, tasks: [task] }],
        quiz_runs: [{ ...run, ...none, scope_skill: null, skills: ["m-circles"], trial }],
      };
      return (await load()).work.find((w) => w.from === 0)?.state;
    };
    expect(await state(false)).toBe("todo");
    expect(await state(true)).toBe("done");
    expect(await state()).toBe("done");
  });

  describe('"Mistakes to fix"', () => {
    const day = "2026-12-30";
    const task = {
      id: `review:mistakes:${day}`,
      type: "review",
      skillId: "mistakes",
      why: "Go back over what you missed",
      since: day,
    };
    const review = (scope: string, completed_at: string | null) => ({
      completed_at,
      mode: "review",
      scope,
      skill: null,
      scope_skill: null,
      skills: null,
      trial: null,
      moved: null,
      tested: null,
    });
    const state = async () => (await load()).work.find((w) => w.from === 0)?.state;
    beforeEach(() => {
      rows = {
        study_plan_days: [{ day, tasks: [task] }],
        quiz_run_responses: [quiz(8), quiz(9)],
      };
    });

    it("is done by the whole review, not by one mistake fixed", async () => {
      // one of the two fixed after a set: the other is still open
      rows.quiz_run_responses.push(
        quiz(8, { is_correct: true, answered_at: "2026-12-30T17:00:00Z" })
      );
      rows.quiz_runs = [review("review:part", "2026-12-30T17:00:00Z")];
      expect(await state()).toBe("todo");
      rows.quiz_runs = [review("review:exam:4", "2026-12-30T17:00:00Z")];
      expect(await state()).toBe("todo");
      // the review left half way
      rows.quiz_runs = [review("review:log", null)];
      expect(await state()).toBe("todo");
      // handed in mostly blank
      rows.quiz_runs = [
        { ...review("review:log", "2026-12-30T17:30:00Z"), total: 10, answered: 4 },
      ];
      expect(await state()).toBe("todo");
      // finished, though a question was missed again in it
      rows.quiz_runs = [review("review:log", "2026-12-30T17:30:00Z")];
      expect(await state()).toBe("done");
    });

    it("counts by the student's day, Central, not by the day in London", async () => {
      // 11:30 PM on the 29th and 12:30 AM on the 30th, Central
      rows.quiz_runs = [review("review:log", "2026-12-30T05:30:00Z")];
      expect(await state()).toBe("todo");
      rows.quiz_runs = [review("review:log", "2026-12-30T06:30:00Z")];
      expect(await state()).toBe("done");
    });

    it("is done with nothing left, wherever the last one was fixed", async () => {
      const fixed = { is_correct: true, answered_at: "2026-12-30T17:00:00Z" };
      rows.quiz_run_responses.push(quiz(8, fixed), quiz(9, fixed));
      expect(await state()).toBe("done");
    });

    it("does not wait for a question taken out of the bank", async () => {
      gone = ["m-circles|8"];
      rows.quiz_run_responses = [quiz(8)];
      expect(await state()).toBe("done");
      rows.quiz_run_responses.push(quiz(9));
      expect(await state()).toBe("todo");
    });

    it("waits for a missed Challenge question, and for an exam's", async () => {
      rows.quiz_run_responses = [];
      expect(await state()).toBe("done");
      rows.daily_challenge_answers = [
        {
          question_id: "m-circles|1",
          is_correct: false,
          answered_at: "2026-12-29T18:00:00Z",
        },
      ];
      expect(await state()).toBe("todo");
      rows.quiz_run_responses = [
        quiz(1, { is_correct: true, answered_at: "2026-12-30T17:00:00Z" }),
      ];
      expect(await state()).toBe("done");
      rows.exam_responses = [
        {
          sitting_id: "s1",
          module: "rw1",
          position: 1,
          answer: "A",
          path: null,
          question_id: "rw-main-idea|1",
          is_correct: false,
          seconds: 50,
          exam_sittings: { completed_at: "2026-12-26T18:00:00Z" },
        },
      ];
      expect(await state()).toBe("todo");
    });
  });

  it("gives a skill's missed Challenge question back in that skill's review", async () => {
    const missed = {
      question_id: "m-circles|1",
      is_correct: false,
      answered_at: "2026-12-29T18:00:00Z",
    };
    rows.daily_challenge_answers = [missed];
    const { toReview } = await loadPlanAnswers(db, "c", "2026-11-01", {
      quiz: Promise.resolve([]),
      exam: Promise.resolve([]),
      challenge: Promise.resolve([missed]),
    });
    expect(toReview).toEqual(["m-circles"]);
  });

  it("does not give tomorrow what was done ahead of it today", async () => {
    const day = "2026-12-30";
    const levels = {};
    const tomorrow = async () => (await load(true, { levels })).work.filter((w) => w.from === 1);
    rows = { study_plan_days: [{ day, tasks: [] }] };
    const [first] = await tomorrow();
    const { type, skillId } = first.task!;
    const ahead = {
      id: `${type}:${skillId}:${day}`,
      type,
      skillId,
      why: "",
      since: day,
      done: true,
    };
    rows = { study_plan_days: [{ day, tasks: [ahead] }] };
    const after = await tomorrow();
    expect(after.length).toBeGreaterThan(0);
    // a lesson done is followed by its set; the same piece never comes twice
    expect(after.map((w) => `${w.task!.type}:${w.task!.skillId}`)).not.toContain(
      `${type}:${skillId}`
    );
  });
});

describe("the exam on the plan", () => {
  const sat = (form: number) => ({
    completed_at: "2026-12-20T18:00:00Z",
    form,
    total: 1200,
    reinforce: [],
  });

  it("is the first one not taken yet, not a count of the exams taken", async () => {
    expect((await load()).plan?.examForm).toBe(99);
    expect((await load(true, { exams: [sat(99)] })).plan?.examForm).toBe(11);
    expect((await load(true, { exams: [sat(99), sat(11)] })).plan?.examForm).toBe(15);
  });

  it("is not named when the plan could not be loaded", async () => {
    vi.spyOn(console, "error").mockImplementation(() => {});
    const plan = await loadStudyPlan(
      db,
      {
        userId: "u",
        clerkId: "c",
        own: true,
        free: false,
        satDate: null,
        levels: {},
        scores: [],
        exams: [sat(99)],
        prefs: null,
        done: { dailyDone: false, challengeDone: false },
      },
      {
        account: Promise.reject(new Error("down")),
        runs: Promise.resolve([]),
        answers: Promise.resolve({} as Awaited<PlanReads["answers"]>),
      },
      NOW
    );
    expect(plan.failed).toBe(true);
    expect(plan.plan).toMatchObject({ examDue: null, examForm: null });
  });

  it("paces the exams for a student working toward the Pro guarantee, and no one else", async () => {
    const view = (phase: string) =>
      Promise.resolve({
        standing: {
          phase,
          startDay: "2026-12-01",
          lastDay: "2027-02-28",
          items: [{ key: "exams", count: 1, of: 10, done: false }],
        },
      } as unknown as Awaited<NonNullable<PlanReads["guarantee"]>>);
    const taken = { exams: [{ ...sat(99), completed_at: "2026-12-26T18:00:00Z" }] };
    // every second Saturday for anyone; the next one while ten are needed by February 28
    expect((await load(true, taken)).plan?.examDue).toBe("2027-01-09");
    expect((await load(true, taken, view("working"))).plan?.examDue).toBe("2027-01-02");
    expect((await load(true, taken, view("lapsed"))).plan?.examDue).toBe("2027-01-09");
  });
});

describe("the student's own midnight", () => {
  it("starts and keeps the list of the day it is where they are", async () => {
    const kept = async (zone?: string) => {
      writes = [];
      await load(true, { zone });
      return writes.find((w) => w.table === "study_plan_days")?.value.day;
    };
    expect(await kept()).toBe("2026-12-30");
    expect(await kept("America/New_York")).toBe("2026-12-30");
    // noon in Central is already the next day in Auckland
    expect(await kept("Pacific/Auckland")).toBe("2026-12-31");
  });
});
