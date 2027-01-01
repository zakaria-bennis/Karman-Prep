import { describe, expect, it, vi } from "vitest";

vi.mock("server-only", () => ({}));

import { answeredBy } from "./people";

/** A fake client that answers each table's count with its newest row, and records which tables were read. */
function fakeDb(counts: Record<string, number | "fail">, newest: Record<string, string> = {}) {
  const asked: string[] = [];
  const db = {
    from: (table: string) => {
      asked.push(table);
      const q = {
        select: () => q,
        eq: () => q,
        not: () => q,
        neq: () => q,
        order: () => q,
        limit: () => q,
        then: (
          done: (v: { count: number | null; data: unknown }) => unknown,
          fail: (e: unknown) => unknown
        ) =>
          counts[table] === "fail"
            ? Promise.reject(new Error("boom")).then(undefined, fail)
            : Promise.resolve({
                count: (counts[table] as number) ?? 0,
                data: newest[table] ? [{ at: newest[table] }] : [],
              }).then(done),
      };
      return q;
    },
  };
  return { db: db as never, asked };
}

describe("admin person page: questions answered (data audit, 2026-12-04)", () => {
  it("counts every place a student's answers are kept, not only the retired lesson quizzes", async () => {
    const { db, asked } = fakeDb({
      quiz_run_responses: 120,
      catalog_practice_responses: 7,
      exam_responses: 98,
      daily_challenge_answers: 4,
      question_responses: 0,
    });
    expect((await answeredBy(db, "student")).count).toBe(229);
    expect(asked.sort()).toEqual(
      [
        "catalog_practice_responses",
        "daily_challenge_answers",
        "exam_responses",
        "question_responses",
        "quiz_run_responses",
      ].sort()
    );
  });

  it("an unreadable table counts as none and never fails the page", async () => {
    const { db } = fakeDb({ quiz_run_responses: 10, exam_responses: "fail" });
    expect(await answeredBy(db, "student")).toEqual({ count: 10, last: null });
  });

  it("says when the last of them was, wherever it was answered", async () => {
    const { db } = fakeDb(
      { exam_responses: 86, quiz_run_responses: 2 },
      {
        exam_responses: "2026-12-28T20:00:00+00:00",
        quiz_run_responses: "2026-12-01T20:00:00+00:00",
      }
    );
    expect(await answeredBy(db, "student")).toEqual({
      count: 88,
      last: "2026-12-28T20:00:00+00:00",
    });
  });
});
