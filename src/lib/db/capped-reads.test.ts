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

const DAY = "2026-12-04";
const QID = "00000000-0000-4000-8000-000000000001";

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
});
