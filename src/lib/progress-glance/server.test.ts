import { describe, expect, it, vi } from "vitest";

vi.mock("server-only", () => ({}));
vi.mock("@/lib/school/db", () => ({
  untypedAdmin: () => {
    throw new Error("tests pass a fake client");
  },
}));

import { PAGE } from "@/lib/db/read-all";
import { loadPracticeActivity } from "./server";

type Row = Record<string, unknown>;
/** The most ids one read asked for. */
let longest = 0;
/** Like Supabase: a read without a range stops at 1,000 rows, with no error. */
function fake(tables: Record<string, Row[]>, failing: string[] = []) {
  return {
    from(table: string) {
      let rows = [...(tables[table] ?? [])];
      let range: [number, number] | null = null;
      const q = {
        select: () => q,
        in(column: string, values: unknown[]) {
          longest = Math.max(longest, values.length);
          rows = rows.filter((r) => values.includes(r[column]));
          return q;
        },
        neq(column: string, value: unknown) {
          rows = rows.filter((r) => r[column] !== value);
          return q;
        },
        order: () => q,
        limit: () => q,
        range(from: number, to: number) {
          range = [from, to];
          return q;
        },
        then<T>(resolve: (v: { data: Row[] | null; error: Error | null; count?: number }) => T) {
          if (failing.includes(table))
            return Promise.resolve(resolve({ data: null, error: new Error("down") }));
          const page = range ? rows.slice(range[0], range[1] + 1) : rows.slice(0, PAGE);
          return Promise.resolve(resolve({ data: page, error: null, count: rows.length }));
        },
      };
      return q;
    },
  };
}

describe("practice activity for parents and schools", () => {
  it("asks for a few dozen students at a time, and counts each answer once", async () => {
    const students = Array.from({ length: 250 }, (_, i) => `k${i}`);
    const client = fake({
      quiz_runs: students.map((id) => ({ id: `r-${id}`, student_id: id, completed_at: null })),
      quiz_run_responses: students.map((id) => ({
        student_id: id,
        run_id: `r-${id}`,
        question_id: `q-${id}`,
        skill_id: "ma-02",
        is_correct: true,
        answered_at: "2026-11-08T09:00:00Z",
        response_time_seconds: 10,
      })),
    });
    longest = 0;
    const out = await loadPracticeActivity(students, new Date("2026-11-01"), client as never);
    expect(students.every((id) => out.get(id)!.answers.length === 1)).toBe(true);
    // what one address holds: 8 KB refuses about 230 students (measured 2026-12-31)
    expect(longest).toBe(100);
  });

  it("counts time and answers from skill practice and the quiz-flow runs", async () => {
    const client = fake({
      catalog_practice_sessions: [
        { id: "s1", student_id: "me", skill_id: "ma-01", completed_at: "2026-11-07T10:00:00Z" },
      ],
      catalog_practice_responses: [
        {
          student_id: "me",
          session_id: "s1",
          question_id: "q1",
          is_correct: true,
          answered_at: "2026-11-07T09:00:00Z",
          response_time_seconds: 60,
        },
      ],
      quiz_runs: [{ id: "r1", student_id: "me", completed_at: "2026-11-08T10:00:00Z" }],
      quiz_run_responses: [
        {
          student_id: "me",
          run_id: "r1",
          question_id: "q2",
          skill_id: "ma-02",
          is_correct: false,
          answered_at: "2026-11-08T09:00:00Z",
          response_time_seconds: 90,
        },
        {
          student_id: "me",
          run_id: "r1",
          question_id: "q3",
          skill_id: "ma-02",
          is_correct: true,
          answered_at: "2026-10-01T09:00:00Z",
          response_time_seconds: 500,
        },
      ],
    });
    const out = await loadPracticeActivity(
      ["me"],
      new Date("2026-11-01T00:00:00Z"),
      client as never
    );
    const me = out.get("me")!;
    expect(me.secondsSince).toBe(150);
    expect(me.answers).toHaveLength(3);
    expect(me.lastPracticedAt).toBe("2026-11-08T10:00:00Z");
  });
});

describe("reads past Supabase's 1,000-row stop", () => {
  const answers = (n: number) =>
    Array.from({ length: n }, (_, i) => ({
      id: `a${i}`,
      student_id: "me",
      run_id: "r1",
      question_id: `q${i}`,
      skill_id: "ma-02",
      is_correct: true,
      answered_at: "2026-11-08T09:00:00Z",
      response_time_seconds: 1,
    }));

  it("counts every answer of a busy student", async () => {
    const client = fake({
      quiz_runs: [{ id: "r1", student_id: "me", completed_at: "2026-11-08T10:00:00Z" }],
      quiz_run_responses: answers(2500),
    });
    const out = await loadPracticeActivity(
      ["me"],
      new Date("2026-11-01T00:00:00Z"),
      client as never
    );
    expect(out.get("me")!.answers).toHaveLength(2500);
    expect(out.get("me")!.secondsSince).toBe(2500);
  });

  it("a failed read throws rather than reading as no practice", async () => {
    const client = fake({ quiz_runs: [] }, ["quiz_runs"]);
    await expect(
      loadPracticeActivity(["me"], new Date("2026-11-01T00:00:00Z"), client as never)
    ).rejects.toThrow("down");
  });
});
