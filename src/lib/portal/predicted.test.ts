// The one rule of the predicted score: what the student's Progress page says is what their teacher
// reads (src/lib/school/roster.ts uses the same functions).
import { describe, expect, it, vi } from "vitest";

vi.mock("@sentry/nextjs", () => ({ captureMessage: vi.fn() }));
import type { ExamResult } from "@/lib/exams/result";
import { predictionOf, scoredExams, type ScoreRows } from "./predicted";
import { buildStudent } from "./progress";

// 7 pm Central on December 9
const NOW = Date.parse("2026-12-10T01:00:00Z");
const section = (score: number) => ({ score, right: 20, scored: 45 });
const sitting = (id: string, at: string, reading: number, math: number) => ({
  id,
  completed_at: at,
  form: 1,
  result: {
    total: reading + math,
    reading: section(reading),
    math: section(math),
  } as unknown as ExamResult,
});
const run = (kind: string, at: string, total: number) => ({
  kind,
  completed_at: at,
  result: { right: 50, total: 90, predicted: { total, reading: total / 2, math: total / 2 } },
});
const none: ScoreRows = { runs: [], sittings: [], diagnostics: [] };
const of = (rows: Partial<ScoreRows>) => predictionOf(scoredExams({ ...none, ...rows }), NOW);
const progress = (rows: Partial<ScoreRows>) =>
  buildStudent({
    nowMs: NOW,
    answers: [],
    exams: scoredExams({ ...none, ...rows }),
    kept: [],
    dailyDays: [],
    challengeDays: [],
    sets: [],
    bursts: [],
    testDate: null,
    proficientAt: () => 0,
    proficientNow: 0,
  });

const FIRST = sitting("a", "2026-10-01T18:00:00Z", 500, 520);
const LAST = sitting("b", "2026-12-01T18:00:00Z", 560, 580);

describe("the predicted score", () => {
  it("takes two exams, then is the latest", () => {
    expect(of({})).toEqual({ taken: 0, now: null, first: null });
    expect(of({ sittings: [FIRST] })).toEqual({ taken: 1, now: null, first: null });
    expect(of({ sittings: [LAST, FIRST] })).toEqual({ taken: 2, now: 1140, first: 1020 });
  });

  it("counts two on one Central day once: the later one stands", () => {
    const morning = sitting("c", "2026-12-01T15:00:00Z", 700, 700);
    expect(of({ sittings: [morning, LAST] })).toEqual({ taken: 1, now: null, first: null });
    expect(of({ sittings: [FIRST, LAST, morning] })).toMatchObject({ taken: 2, now: 1140 });
  });

  it("counts older tests and diagnostics too, a diagnostic saved twice once", () => {
    const at = "2026-09-20T15:00:00Z";
    const rows = {
      runs: [run("diagnostic", at, 980), run("practice-set", "2026-12-05T15:00:00Z", 1600)],
      diagnostics: [{ taken_at: at, score_range_low: 900, score_range_high: 1000 }],
      sittings: [LAST],
    };
    expect(of(rows)).toEqual({ taken: 2, now: 1140, first: 980 });
  });

  it("leaves out an exam that has no full result yet", () => {
    const half = { ...LAST, result: { total: 1140 } as unknown as ExamResult };
    expect(of({ sittings: [FIRST, half] })).toMatchObject({ taken: 1, now: null });
  });

  it("is what the student's own Progress page shows, whatever they took", () => {
    const all: Partial<ScoreRows>[] = [
      {},
      { sittings: [FIRST] },
      { sittings: [FIRST, LAST] },
      { sittings: [LAST], runs: [run("full-test", "2026-11-02T03:30:00Z", 1010)] },
      { sittings: [FIRST, LAST, sitting("c", "2026-12-01T15:00:00Z", 700, 700)] },
      // a clock ahead of ours: tomorrow's exam is not on either page
      { sittings: [FIRST, LAST, sitting("d", "2026-12-12T15:00:00Z", 800, 800)] },
    ];
    for (const rows of all) {
      const mine = progress(rows);
      const teachers = of(rows);
      expect(mine.now).toBe(teachers.now ?? 0);
      expect(mine.exams.length).toBe(teachers.taken);
      if (teachers.first !== null) expect(mine.exams[0].score).toBe(teachers.first);
    }
  });
});
