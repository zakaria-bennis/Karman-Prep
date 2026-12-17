import { describe, expect, it, vi } from "vitest";

/**
 * Data audit review, 2026-12-04: the streak's practice days come from daily-question answers,
 * practice sessions and quiz runs, no longer from every point award. A run or session started and
 * not finished still counts the days it was answered on, including a later day it was resumed on.
 * Invented ids only; times at noon UTC so the Central-time day is the same date.
 */
vi.mock("server-only", () => ({}));
vi.mock("@/lib/supabase/server", () => ({ createAdminClient: () => ({}) }));

import { memorySupabase } from "@/test/memory-supabase";
import { practiceDaysFor } from "./context";

const day = (d: string) => `${d}T18:00:00.000Z`;
const recent = (back: number) =>
  new Date(Date.now() - back * 86_400_000).toISOString().slice(0, 10);

describe("practice days", () => {
  it("count a run started and not finished, and the later day it was answered on", async () => {
    const [started, resumed] = [recent(3), recent(1)];
    const { client } = memorySupabase({
      quiz_runs: [
        { id: "run-open", student_id: "student", started_at: day(started), completed_at: null },
      ],
      quiz_run_responses: [
        { id: "r1", run_id: "run-open", answered_at: day(started) },
        { id: "r2", run_id: "run-open", answered_at: day(resumed) },
      ],
    });
    const days = await practiceDaysFor(client as never, "student");
    expect(days).toEqual([started, resumed]);
  });

  it("count a practice session resumed on a later day, and a finished run's start and end", async () => {
    const [a, b, c, d] = [recent(9), recent(7), recent(5), recent(4)];
    const { client } = memorySupabase({
      catalog_practice_sessions: [
        { id: "session-open", student_id: "student", started_at: day(a), completed_at: null },
      ],
      catalog_practice_responses: [{ id: "c1", session_id: "session-open", answered_at: day(b) }],
      quiz_runs: [
        { id: "run-done", student_id: "student", started_at: day(c), completed_at: day(d) },
        { id: "run-other", student_id: "someone-else", started_at: day(c), completed_at: null },
      ],
      daily_challenge_answers: [],
    });
    const days = await practiceDaysFor(client as never, "student");
    expect(days).toEqual([a, b, c, d]);
  });
});
