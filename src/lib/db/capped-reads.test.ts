// Data audit, 2026-12-04: the live database hands back at most 1,000 rows a read, however many are
// asked for. These reads used one capped read and now page through every row or count in the
// database. Each test stores more than 1,000 rows in the in-memory database (which keeps the same
// cap) so the cut cannot come back unseen. Invented ids only.
import { beforeEach, describe, expect, it, vi } from "vitest";
import { memorySupabase } from "@/test/memory-supabase";

const t = vi.hoisted(() => ({ tables: {} as Record<string, Record<string, unknown>[]> }));
vi.mock("server-only", () => ({}));
vi.mock("@/lib/supabase/server", async () => {
  const { memorySupabase: mem } = await import("@/test/memory-supabase");
  return { createAdminClient: () => mem(t.tables).client };
});

import { challengeCrowd, challengeStats } from "@/lib/daily-ten/challenge";
import { answerTimesSince } from "@/lib/admin/portal/answers-since";

const DAY = "2026-12-04";
const QID = "00000000-0000-4000-8000-000000000001";
const id = (n: number) => `00000000-0000-4000-8000-${String(n).padStart(12, "0")}`;

beforeEach(() => {
  t.tables = memorySupabase({}).tables;
});

describe("reads past 1,000 rows", () => {
  it("the challenge's share of right answers counts every student", async () => {
    // 1,500 students answered; the first 1,000 stored all got it wrong, the last 500 right
    t.tables.daily_challenge_answers = Array.from({ length: 1500 }, (_, i) => ({
      day: DAY,
      subject: "math",
      student_id: `student-${String(i).padStart(4, "0")}`,
      question_id: QID,
      student_answer: i < 1000 ? "B" : "A",
      is_correct: i >= 1000,
      active_ms: 30_000,
    }));
    expect(await challengeStats(DAY, "math", QID)).toEqual({ answered: 1500, right: 500 });
    const crowd = await challengeCrowd(DAY, "math", QID);
    expect(crowd?.players).toBe(1500);
  });

  it("the admin's answers of the last 30 days count every saved answer", async () => {
    const since = "2026-11-04T00:00:00.000Z";
    t.tables.quiz_run_responses = Array.from({ length: 1300 }, (_, i) => ({
      id: id(i),
      answered_at: "2026-12-01T12:00:00.000Z",
      // a time trial's 100 unanswered questions are kept as blank rows: not answers
      student_answer: i < 100 ? "" : "A",
    }));
    t.tables.catalog_practice_responses = Array.from({ length: 1100 }, (_, i) => ({
      id: id(i),
      answered_at: "2026-12-02T12:00:00.000Z",
    }));
    // one answer older than the window
    t.tables.catalog_practice_responses.push({ id: id(5000), answered_at: "2026-10-01T00:00:00Z" });
    t.tables.question_responses = [];
    t.tables.exam_responses = [];
    t.tables.daily_challenge_answers = [];
    const times = await answerTimesSince(memorySupabase(t.tables).client as never, since);
    expect(times).toHaveLength(1200 + 1100);
  });

  it("the admin 30-day answers are unknown, not short, when a source cannot be read", async () => {
    const chain = (table: string): unknown =>
      new Proxy(
        {},
        {
          get: (_, key) =>
            key === "range"
              ? () =>
                  Promise.resolve(
                    table === "exam_responses"
                      ? { data: null, error: { message: "down" } }
                      : { data: [{ answered_at: "2026-12-03T12:00:00Z" }], error: null }
                  )
              : () => chain(table),
        }
      );
    const quiet = vi.spyOn(console, "error").mockImplementation(() => undefined);
    const times = await answerTimesSince({ from: chain } as never, "2026-11-04T00:00:00Z");
    expect(times).toBeNull();
    quiet.mockRestore();
  });
});
