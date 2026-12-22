// The answers of a timed section under way (reliability A10): a reopened round brings them back, ungraded,
// and the submit grades the one given last. Real submit and real resume on an in-memory database.
// Invented ids and questions.
import { beforeEach, describe, expect, it, vi } from "vitest";
import { memorySupabase } from "@/test/memory-supabase";

const t = vi.hoisted(() => ({
  tables: {} as Record<string, Record<string, unknown>[]>,
  /** the kept answers cannot be read */
  down: false,
}));
vi.mock("server-only", () => ({}));
vi.mock("@/lib/supabase/server", async () => {
  const { memorySupabase: mem } = await import("@/test/memory-supabase");
  const down = {
    select: () => ({ eq: () => ({ limit: async () => ({ data: null, error: {} }) }) }),
  };
  return {
    createAdminClient: () => {
      const { client } = mem(t.tables);
      const from = client.from.bind(client);
      client.from = ((name: string) =>
        t.down && name === "quiz_run_picks" ? down : from(name)) as typeof client.from;
      return client;
    },
  };
});
// what a finish pays and moves is not this test's subject
vi.mock("./finish-run", () => ({
  isDue: () => false,
  finishRun: vi.fn(),
  finishIfDue: async (run: unknown) => run,
  viewAfterFinish: () => ({}),
}));

import { answersToGrade } from "./run-picks";
import { resumeRun, submitSection } from "./runs";

const RUN = "00000000-0000-4000-8000-0000000000f1";
const q = (n: number) => `00000000-0000-4000-8000-0000000000a${n}`;
const snapshot = (id: string) => ({
  binding: { questionId: id, catalogSkillId: "invented-skill" },
  student: { id, difficulty_level: 3, answer_format: "multiple_choice", answer_choices: [] },
  answer: { correctAnswer: "A" },
  review: {},
});
const at = (minute: number) => `2026-12-12T15:0${minute}:00.000Z`;
const pick = (id: string, answer: string | null, minute: number) => ({
  run_id: RUN,
  question_id: id,
  answer,
  answered_at: at(minute),
});

beforeEach(() => {
  t.down = false;
  t.tables = memorySupabase({
    quiz_runs: [
      {
        id: RUN,
        student_id: "kid",
        kind: "time-trial",
        run_key: "time-trial:x",
        scope: "math",
        form: {
          title: "Time trial",
          grading: "end",
          sections: [
            { key: "m1", title: "Math", subject: "math", seconds: 900, questionIds: [q(1), q(2)] },
          ],
        },
        snapshots: [snapshot(q(1)), snapshot(q(2))],
        sequence: [],
        started_at: at(0),
        completed_at: null,
        result: null,
      },
    ],
    quiz_run_responses: [],
    quiz_run_picks: [pick(q(1), "C", 5)],
  }).tables;
});

const graded = () =>
  Object.fromEntries(
    t.tables.quiz_run_responses.map((r) => [r.question_id, r.student_answer as string])
  );
const submit = (answers: Record<string, string>, given?: Record<string, string>) =>
  submitSection("kid", { runId: RUN, sectionKey: "m1", answers, seconds: 300, given });

describe("a time trial opened again", () => {
  it("brings back what was answered, with nothing graded or revealed", async () => {
    const view = await resumeRun("kid", RUN);
    expect(view.picked).toEqual({ [q(1)]: { answer: "C", at: at(5) } });
    expect(view.reviews).toEqual({});
    expect(view.answered).toBe(0);
    // no graded row either: levels, Progress and the Mistake Log read those
    expect(graded()).toEqual({});
  });
});

describe("a submit", () => {
  it("grades an answer this device never had", async () => {
    await submit({ [q(2)]: "B" }, { [q(2)]: at(6) });
    expect(graded()).toEqual({ [q(1)]: "C", [q(2)]: "B" });
  });

  it("grades the answer given last, a cleared one too", async () => {
    await submit({ [q(1)]: "A" }, { [q(1)]: at(4) });
    expect(graded()).toEqual({ [q(1)]: "C", [q(2)]: "" });
    t.tables.quiz_run_responses.length = 0;
    await submit({ [q(1)]: "A" }, { [q(1)]: at(6) });
    expect(graded()[q(1)]).toBe("A");
    t.tables.quiz_run_responses.length = 0;
    // cleared here after it was kept
    await submit({}, { [q(1)]: at(6) });
    expect(graded()[q(1)]).toBe("");
  });

  it("is not lost when the kept answers cannot be read: what was sent is graded", async () => {
    t.down = true;
    const quiet = vi.spyOn(console, "error").mockImplementation(() => undefined);
    await submit({ [q(1)]: "A" }, { [q(1)]: at(4) });
    expect(graded()).toEqual({ [q(1)]: "A", [q(2)]: "" });
    quiet.mockRestore();
  });

  it("from a tab open since before this, what it sends stands", () => {
    expect(
      answersToGrade(["a", "b"], { answers: { a: "A" } }, { a: { answer: "C", at: at(9) } })
    ).toEqual({ a: "A", b: "" });
  });
});
