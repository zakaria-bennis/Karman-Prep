import type { SupabaseClient } from "@supabase/supabase-js";
import { describe, expect, it, vi } from "vitest";
import { canAccess } from "./access";
import { PLAN_ENTITLEMENTS } from "./catalog";
import { getUsage, supabasePlanDataSource } from "./resolve";

vi.mock("@/lib/supabase/server", () => ({
  createAdminClient: () => {
    throw new Error("tests pass a fake client");
  },
}));

type Row = Record<string, unknown>;

/** A tiny in-memory stand-in for the Supabase query builder: the filters usage counting uses. */
function fakeClient(
  tables: Record<string, Row[]>,
  /** The day Free's questions count from (free-start.ts). */
  freeFrom: string | null = null
): SupabaseClient {
  const from = (table: string) => {
    let rows = [...(tables[table] ?? [])];
    let head = false;
    let slice: [number, number] | null = null;
    const query = {
      select(_columns: string, options?: { count?: string; head?: boolean }) {
        head = options?.head === true;
        return query;
      },
      eq(column: string, value: unknown) {
        rows = rows.filter((row) => row[column] === value);
        return query;
      },
      in(column: string, values: unknown[]) {
        rows = rows.filter((row) => values.includes(row[column]));
        return query;
      },
      is(column: string, value: null) {
        rows = rows.filter((row) => (row[column] ?? null) === value);
        return query;
      },
      not(column: string, _op: "is", value: null) {
        rows = rows.filter((row) => (row[column] ?? null) !== value);
        return query;
      },
      order() {
        return query;
      },
      range(start: number, end: number) {
        slice = [start, end];
        return query;
      },
      then<T>(resolve: (value: { data: Row[] | null; count: number; error: null }) => T) {
        const data = slice ? rows.slice(slice[0], slice[1] + 1) : rows;
        return Promise.resolve(
          resolve({ data: head ? null : data, count: rows.length, error: null })
        );
      },
    };
    return query;
  };
  const rpc = async () => ({ data: freeFrom, error: null });
  return { from, rpc } as unknown as SupabaseClient;
}

const ME = "user_me";
const OTHER = "user_other";

const TABLES: Record<string, Row[]> = {
  catalog_practice_responses: [
    { id: "cr1", student_id: ME, session_id: "s1", question_id: "q1" },
    { id: "cr2", student_id: ME, session_id: "s1", question_id: "q2" },
  ],
  question_responses: [
    { id: "qr1", student_id: ME, attempt_id: "a1", question_id: "q2" },
    { id: "qr2", student_id: ME, attempt_id: "a1", question_id: "q3" },
  ],
  // each answer carries its quiz's kind, as the joined row does
  quiz_run_responses: [
    { id: "rr1", student_id: ME, "quiz_runs.kind": "daily-ten", question_id: "q4" },
    { id: "rr2", student_id: ME, "quiz_runs.kind": "practice-set", question_id: "q5" },
    { id: "rr3", student_id: ME, "quiz_runs.kind": "domain-quiz", question_id: "q1" },
    { id: "rr4", student_id: ME, "quiz_runs.kind": "full-test", question_id: "q6" },
    { id: "rr5", student_id: ME, "quiz_runs.kind": "full-test", question_id: "q7" },
    { id: "rr6", student_id: ME, "quiz_runs.kind": "diagnostic", question_id: "q8" },
    { id: "rr7", student_id: OTHER, "quiz_runs.kind": "practice-set", question_id: "q9" },
  ],
  daily_challenge_answers: [
    { day: "2026-11-08", student_id: ME, question_id: "q10" },
    { day: "2026-11-08", student_id: OTHER, question_id: "q10" },
  ],
};

describe("Free plan usage from the database", () => {
  const source = supabasePlanDataSource(fakeClient(TABLES));

  it("counts distinct questions across skill practice, node quizzes and quiz runs", async () => {
    // q1-q3 from practice and node quizzes, q4 (Daily 10), q5 (set), q1 again (Domain quiz).
    // q10 (Daily Challenge) is free on every plan and is not counted.
    expect(await source.answeredQuestionCount(ME)).toBe(5);
  });

  it("leaves the full-length tests, the diagnostic and other students out of the 100", async () => {
    // the other student's practice-set answer counts; their Daily Challenge answer does not
    const other = await source.answeredQuestionCount(OTHER);
    expect(other).toBe(1);
    const onlyTests = supabasePlanDataSource(
      fakeClient({
        quiz_run_responses: TABLES.quiz_run_responses.filter((r) =>
          ["full-test", "diagnostic"].includes(r["quiz_runs.kind"] as string)
        ),
      })
    );
    expect(await onlyTests.answeredQuestionCount(ME)).toBe(0);
  });

  it("counts from the day a student's school time ended, a question answered again included", async () => {
    const from = "2027-08-31T12:00:00.000Z";
    const answers = ["2027-05-01", "2027-08-31T11:59:59Z", "2027-08-31T12:00:00Z", "2027-09-02"];
    const rows = answers.map((answered_at, i) => ({
      id: `a${i}`,
      student_id: ME,
      question_id: ["q1", "q2", "q1", "q3"][i],
      answered_at,
    }));
    const count = (start: string | null) =>
      supabasePlanDataSource(
        fakeClient({ catalog_practice_responses: rows }, start)
      ).answeredQuestionCount(ME);
    expect(await count(null)).toBe(3);
    expect(await count(from)).toBe(2);
  });

  it("feeds Free's question count", async () => {
    const free = { entitlements: PLAN_ENTITLEMENTS.free };
    const usage = await getUsage(ME, source);
    expect(usage).toEqual({ questionsAnswered: 5 });
    expect(canAccess(free, "question:new", usage)).toBe(true);
  });
});
