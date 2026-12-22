// What the store and its answers reader make of the account's rows, over a stand-in for the database.
import { beforeEach, describe, expect, it, vi } from "vitest";
import type { SupabaseClient } from "@supabase/supabase-js";

vi.mock("server-only", () => ({}));
vi.mock("@/lib/exams/store", () => ({ paceNorms: async () => new Map() }));
vi.mock("@/lib/play/server/pool72", () => ({
  skills72Of: async (asked: { questionId: string }[]) =>
    new Map(asked.map((a) => [a.questionId, { id: a.questionId.split("|")[0] }])),
}));
import { loadPlanAnswers } from "./answers";
import { loadStudyPlan } from "./store";

type Rows = Record<string, unknown[]>;
let rows: Rows;
let writes: { table: string; how: string; value: Record<string, unknown> }[];
/** Answers every query with the table's rows, and keeps what is written. */
const db = {
  from(table: string) {
    const data = rows[table] ?? [];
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
  question_id: `m-circles|${n}`,
  skill_id: "",
  difficulty: 3,
  is_correct: false,
  used_hint: false,
  response_time_seconds: 80,
  answered_at: `2026-12-2${n}T18:00:00Z`,
  ...over,
});
const load = (own = true, over: Partial<Parameters<typeof loadStudyPlan>[1]> = {}) =>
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
    NOW
  );

beforeEach(() => {
  rows = {};
  writes = [];
});

describe("the answers", () => {
  it("are newest first, know a changed answer, and leave out a hint", async () => {
    rows = {
      quiz_run_responses: [quiz(5), quiz(4, { is_correct: true, used_hint: true })],
      quiz_response_signals: [{ run_id: "r1", question_id: "m-circles|5", first_pick: "B" }],
      quiz_questions: [
        { id: "m-circles|5", correct_answer: "B", difficulty_level: 3 },
        { id: "rw-main-idea|1", correct_answer: "A", difficulty_level: 6 },
      ],
      exam_responses: [
        {
          question_id: "rw-main-idea|1",
          is_correct: true,
          seconds: 50,
          exam_sittings: { completed_at: "2026-12-26T18:00:00Z" },
        },
      ],
    };
    const { answers, toReview } = await loadPlanAnswers(db, "c", "2026-11-01");
    expect(answers.map((a) => [a.skillId, a.ok, a.changed, a.difficulty])).toEqual([
      ["rw-main-idea", true, undefined, 6],
      ["m-circles", false, true, 3],
      ["m-circles", false, false, 3],
    ]);
    expect(answers.every((a) => a.expected > 0)).toBe(true);
    expect(toReview).toEqual(["m-circles"]);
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
});
