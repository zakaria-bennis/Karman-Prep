// The one rule of the predicted score: what the student's Progress page says is what their teacher
// reads (src/lib/school/roster.ts uses the same functions).
import { describe, expect, it, vi } from "vitest";

vi.mock("@sentry/nextjs", () => ({ captureMessage: vi.fn() }));
import type { ExamResult } from "@/lib/exams/result";
import { levelCheckScores, predictionOf, scoredExams, type ScoreRows } from "./predicted";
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
  predicted: { total, reading: total / 2, math: total / 2 },
});
const none: ScoreRows = { runs: [], sittings: [] };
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

  it("counts an older full test too, and no practice", () => {
    const rows = {
      runs: [
        run("full-test", "2026-09-20T15:00:00Z", 980),
        run("practice-set", "2026-12-05T15:00:00Z", 1600),
      ],
      sittings: [LAST],
    };
    expect(of(rows)).toEqual({ taken: 2, now: 1140, first: 980 });
  });

  it("never counts the level check: 22 questions are not a full-length exam", () => {
    const check = run("diagnostic", "2026-09-20T15:00:00Z", 980);
    expect(of({ runs: [check] })).toEqual({ taken: 0, now: null, first: null });
    expect(of({ runs: [check], sittings: [LAST] })).toEqual({ taken: 1, now: null, first: null });
    expect(progress({ runs: [check], sittings: [LAST] }).exams.map((e) => e.score)).toEqual([1140]);
  });

  it("keeps the level check's estimate for the study plan, one saved twice once", () => {
    const at = "2026-09-20T15:00:00Z";
    const range = (taken_at: string) => ({
      taken_at,
      score_range_low: 900,
      score_range_high: 1000,
    });
    expect(
      levelCheckScores([run("diagnostic", at, 980)], [range(at), range("2026-08-01T15:00:00Z")])
    ).toMatchObject([{ total: 980, rw: 490, math: 490 }, { total: 950 }]);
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
