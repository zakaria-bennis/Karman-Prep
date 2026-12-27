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
      let right: unknown;
      const rows = () =>
        (m.tables[table] ?? []).filter(
          (r) => right === undefined || (r as { is_correct?: unknown }).is_correct === right
        );
      let head = false;
      let counted = false;
      const q = {
        // a head count gives the total and no rows; a counted page (readAllCounted) both
        select: (_columns?: string, opts?: { head?: boolean; count?: string }) => {
          head = !!opts?.head;
          counted = !!opts?.count;
          return q;
        },
        eq: (column: string, value: unknown) => {
          if (column === "is_correct") right = value;
          return q;
        },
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
            ...(counted ? { count: rows().length } : {}),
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
import { loadLevels72, threeInARow } from "./levels72";
import { BRIDGE } from "@/lib/portal/skill-bridge";
import { SKILLS72 } from "@/lib/skills/ids72";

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

describe("a run's level before it finishes (data audit, 2026-12-04)", () => {
  it("leaves the finishing run's own answers out of the bridge", async () => {
    // a student whose only answers are in the run that is finishing now: four right answers in one
    // catalog skill. Read as they stand, the bridge already gives some 72-skill a level for them, and
    // the run's move would then be counted on top (a first Daily 10 went Not started to Understanding)
    m.tables.quiz_run_responses = Array.from({ length: 4 }, (_, i) => ({
      run_id: "run-now",
      question_id: qid(i),
      skill_id: "rw-skill-central-ideas-and-details",
      is_correct: true,
      used_hint: false,
      answered_at: at(i),
      response_time_seconds: 30,
    }));
    const after = await loadLevels72("student");
    const moved = [...after.levels].filter(([, level]) => level > 0);
    expect(moved.length).toBeGreaterThan(0);
    const before = await loadLevels72("student", "run-now");
    expect([...before.levels].filter(([, level]) => level > 0)).toEqual([]);
  });

  const fourRight = (run: string, from: number) =>
    Array.from({ length: 4 }, (_, i) => ({
      run_id: run,
      question_id: qid(from + i),
      skill_id: "rw-skill-central-ideas-and-details",
      is_correct: true,
      used_hint: false,
      answered_at: at(from + i),
      response_time_seconds: 30,
    }));

  it("leaves out only that run: another run's answers still count", async () => {
    m.tables.quiz_run_responses = [...fourRight("run-before", 0), ...fourRight("run-now", 10)];
    const before = await loadLevels72("student", "run-now");
    expect([...before.levels].filter(([, level]) => level > 0).length).toBeGreaterThan(0);
  });

  it("3 right in a row earn Bronze whichever of the skill's corners they fall in (2026-12-25)", () => {
    const name = Object.keys(BRIDGE).find((k) => BRIDGE[k].length >= 3)!;
    const id = SKILLS72.find((s) => s.name === name)!.id;
    const row = (marks: string) =>
      [...marks].map((mark, i) => ({
        subSkillId: BRIDGE[name][i % 3],
        correct: mark !== "0",
        hint: mark === "h",
        at: at(i),
      }));
    expect(threeInARow(row("111")).has(id)).toBe(true);
    expect(threeInARow(row("0111")).has(id)).toBe(true);
    expect(threeInARow(row("111").reverse()).has(id)).toBe(true);
    for (const marks of ["11", "11011", "11h1"])
      expect(threeInARow(row(marks)).has(id), marks).toBe(false);
  });

  it("a saved level stands beside a left-out run", async () => {
    const saved = SKILLS72[0].id;
    m.tables.student_skill72_levels = [{ skill_id: saved, level: 2, sets: 1 }];
    m.tables.quiz_run_responses = fourRight("run-now", 0);
    const before = await loadLevels72("student", "run-now");
    expect(before.levels.get(saved)).toBe(2);
  });
});
