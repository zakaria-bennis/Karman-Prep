import { describe, expect, it, vi } from "vitest";

/** Saved answers, each with its run's student and kind. The stand-in database applies the guard's
 *  own filters to them and counts what is left, so the tests read what the guard decides. */
type Row = { student: string; kind: string; at: string; grading?: string };
const db = vi.hoisted(() => ({ rows: [] as Row[] }));
vi.mock("@/lib/supabase/server", () => ({
  createAdminClient: () => ({
    from: () => {
      const keep: ((r: Row) => boolean)[] = [];
      const q: Record<string, unknown> = {};
      q.select = () => q;
      q.eq = (col: string, v: string) => {
        if (col === "student_id") keep.push((r) => r.student === v);
        return q;
      };
      q.not = (col: string, op: string, list: string) => {
        const kinds = list.replace(/[()]/g, "").split(",");
        if (col === "quiz_runs.kind" && op === "in") keep.push((r) => !kinds.includes(r.kind));
        return q;
      };
      q.or = (rule: string, o: { referencedTable: string }) => {
        if (
          rule === "form->>grading.is.null,form->>grading.neq.end" &&
          o.referencedTable === "quiz_runs"
        )
          keep.push((r) => r.grading !== "end");
        return q;
      };
      q.gte = (col: string, v: string) => {
        if (col === "answered_at") keep.push((r) => r.at >= v);
        return q;
      };
      q.then = (ok: (v: unknown) => unknown) =>
        Promise.resolve({
          count: db.rows.filter((r) => keep.every((k) => k(r))).length,
          error: null,
        }).then(ok);
      return q;
    },
  }),
}));

import { FREEZES, PACE, PaceError, assertAnswerPace, overPace } from "./pace-guard";

describe("the pace a person can keep", () => {
  it("lets a quick student through", () => {
    // ten answers in a minute is six seconds each: fast, and human
    expect(overPace(10, PACE.answers)).toBe(false);
    expect(overPace(PACE.answers - 1, PACE.answers)).toBe(false);
  });
  it("stops the one after the limit", () => {
    expect(overPace(PACE.answers, PACE.answers)).toBe(true);
    expect(overPace(PACE.starts, PACE.starts)).toBe(true);
  });
  it("sits well above any honest pace: three seconds a question, sustained for a minute", () => {
    expect(PACE.windowMs / PACE.answers).toBeLessThanOrEqual(3000);
  });
  it("freezes for longer only at a pace no student holds: under 15 seconds a question", () => {
    for (const step of FREEZES) {
      expect(step.windowMs / step.answers).toBeLessThan(15_000);
      // and a longer step never asks for a quicker pace than a shorter one
      expect(step.windowMs).toBeGreaterThan(PACE.windowMs);
    }
    // a quick, honest student: a question every 20 seconds for an hour
    expect(overPace(180, FREEZES[1].answers)).toBe(false);
  });
});

describe("answers counted toward the pace", () => {
  const now = Date.parse("2026-12-09T15:00:00Z");
  const ago = (seconds: number) => new Date(now - seconds * 1000).toISOString();
  const answers = (n: number, kind: string, secondsAgo: number, student = "s1"): Row[] =>
    Array.from({ length: n }, () => ({ student, kind, at: ago(secondsAgo) }));

  it("a time trial's 27 answers, saved together a moment ago, never stop the next set", async () => {
    db.rows = [...answers(27, "time-trial", 20), ...answers(2, "practice-set", 5)];
    await expect(assertAnswerPace("s1", now)).resolves.toBeUndefined();
  });

  it("the diagnostic's sections are left out the same way", async () => {
    db.rows = answers(30, "diagnostic", 10);
    await expect(assertAnswerPace("s1", now)).resolves.toBeUndefined();
  });

  it("a mistakes homework of twenty, handed in at once, never stops the next quiz", async () => {
    db.rows = answers(20, "practice-set", 20).map((r) => ({ ...r, grading: "end" }));
    await expect(assertAnswerPace("s1", now)).resolves.toBeUndefined();
  });

  it("twenty answers one at a time in a minute are still stopped", async () => {
    db.rows = [...answers(PACE.answers, "practice-set", 30), ...answers(27, "time-trial", 20)];
    await expect(assertAnswerPace("s1", now)).rejects.toBeInstanceOf(PaceError);
  });

  it("another student's answers and answers older than the window do not count", async () => {
    db.rows = [...answers(25, "practice-set", 10, "s2"), ...answers(25, "practice-set", 120)];
    await expect(assertAnswerPace("s1", now)).resolves.toBeUndefined();
  });
});
