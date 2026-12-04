import { beforeEach, describe, expect, it, vi } from "vitest";

/**
 * Data audit, 2026-12-04: the live database hands back at most 1,000 rows a read however many are
 * asked for (measured: `.limit(5000)` on quiz_questions returned 1,000). A busy student's answers
 * pass that in weeks. These reads now page through every row (src/lib/db/read-all.ts). The fake
 * client below serves rows the way the database does: a `.limit()` read stops at 1,000, a `.range()`
 * read gives that slice, never more than 1,000. Invented ids only.
 */
const CAP = 1000;
const m = vi.hoisted(() => ({ tables: {} as Record<string, Record<string, unknown>[]> }));

vi.mock("server-only", () => ({}));
vi.mock("@/lib/supabase/server", () => ({
  createAdminClient: () => ({
    from: (table: string) => {
      const rows = () => m.tables[table] ?? [];
      let head = false;
      const q = {
        // a head count (readAllCounted) gives the total and no rows, as the database does
        select: (_columns?: string, opts?: { head?: boolean }) => {
          head = !!opts?.head;
          return q;
        },
        eq: () => q,
        in: () => q,
        neq: () => q,
        not: () => q,
        is: () => q,
        order: () => q,
        limit: () => ({
          then: (done: (v: unknown) => unknown) =>
            Promise.resolve(done({ data: rows().slice(0, CAP), error: null })),
        }),
        range: (from: number, to: number) =>
          Promise.resolve({
            data: rows().slice(from, Math.min(to + 1, from + CAP)),
            error: null,
          }),
        then: (done: (v: unknown) => unknown) =>
          Promise.resolve(
            done(
              head
                ? { data: null, count: rows().length, error: null }
                : { data: rows().slice(0, CAP), error: null }
            )
          ),
      };
      return q;
    },
  }),
}));

import { missedQuestions } from "./missed";
import { answeredInRuns } from "@/lib/assembler/run-store";
import { loadRunAnswers } from "@/lib/student/skill-levels-server";

const qid = (n: number) => `00000000-0000-4000-8000-${String(n).padStart(12, "0")}`;
const at = (n: number) => new Date(Date.UTC(2026, 0, 1) + n * 60_000).toISOString();

beforeEach(() => {
  m.tables = {};
});

describe("student answer reads past 1,000 rows", () => {
  it("the Mistake Log's misses include an answer past the thousandth", async () => {
    // 2,345 answers, newest first; only the very last (oldest) one is wrong
    m.tables.quiz_run_responses = Array.from({ length: 2345 }, (_, i) => ({
      question_id: qid(i),
      skill_id: "invented-skill",
      is_correct: i !== 2344,
      answered_at: at(2345 - i),
    }));
    const missed = await missedQuestions("student");
    expect(missed.map((x) => x.questionId)).toEqual([qid(2344)]);
  });

  it("levels and the Mistake Log read the NEWEST answers too, not only the oldest thousand", async () => {
    m.tables.quiz_run_responses = Array.from({ length: 1500 }, (_, i) => ({
      run_id: "run",
      question_id: qid(i),
      skill_id: "invented-skill",
      is_correct: true,
      used_hint: false,
      answered_at: at(i),
      response_time_seconds: 30,
    }));
    const answers = await loadRunAnswers("student");
    expect(answers).toHaveLength(1500);
    expect(answers.at(-1)?.at).toBe(at(1499));
  });

  it("the answered-before list holds every answer of every run", async () => {
    m.tables.quiz_runs = Array.from({ length: 1200 }, (_, i) => ({ id: `run-${i}` }));
    m.tables.quiz_run_responses = Array.from({ length: 1800 }, (_, i) => ({
      question_id: qid(i),
      answered_at: at(i),
    }));
    const heard = await answeredInRuns("student");
    // every one of the 1,800 answers is seen (each chunk of runs pages through all of them here)
    expect(heard.size).toBe(1800);
    expect(heard.get(qid(1799))).toBe(at(1799));
  });
});
