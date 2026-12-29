// Between publishing the 79 skills and the hand move, a student has rows under skills that have ended. They are read as
// one with the row of the skill that carries on, and what is written then is what every reader sees (review, 2026-12-27).
// In-memory database, invented students only.
import { beforeEach, describe, expect, it, vi } from "vitest";
import { memorySupabase } from "@/test/memory-supabase";

const t = vi.hoisted(() => ({ tables: {} as Record<string, Record<string, unknown>[]> }));
vi.mock("server-only", () => ({}));
vi.mock("@/lib/supabase/server", () => ({
  createAdminClient: () => memorySupabase(t.tables).client,
}));
vi.mock("./coins", async (actual) => ({
  ...(await actual<typeof import("./coins")>()),
  walletRead: vi.fn(async () => ({ coins: 0, keys: [] })),
  currentMultiplierRead: vi.fn(async () => 1),
}));
vi.mock("./unpaid-coins", () => ({ settleEarlierRuns: vi.fn(async () => false) }));

const { loadReviews, reviewRowsFor, saveReviewRows } = await import("./reviews");
const { loadLevels72, readStored72Read, saveLevels72 } = await import("./levels72");
const { planPlay } = await import("./plan-play");
const { atRisk72, level72 } = await import("@/lib/skills/level72");

const ME = "student-invented";
const level = (skill_id: string, level: number, more: object = {}) => ({
  student_id: ME,
  skill_id,
  level,
  sets: 2,
  at_risk: false,
  ...more,
});
beforeEach(() => void (t.tables = {}));

/** The rows as a screen reads them: each under the id it is stored with. */
const raw = () =>
  new Map(
    (t.tables.student_skill72_levels as ReturnType<typeof level>[]).map((r) => [
      r.skill_id,
      { level: r.level, atRisk: r.at_risk },
    ])
  );

describe("a review saved under a skill that has ended", () => {
  it("moves on once it is answered, and does not come back every day", async () => {
    t.tables.student_skill72_reviews = [
      { student_id: ME, skill_id: "m-radians", step: 1, due_on: "2026-12-20" },
    ];
    const rows = reviewRowsFor(
      await loadReviews(ME),
      [{ skillId: "m-circles", ok: true }],
      "2026-12-27"
    );
    await saveReviewRows(ME, rows);
    expect(rows[0].dueOn > "2026-12-27").toBe(true);
    expect(await loadReviews(ME)).toEqual([
      { skillId: "m-circles", step: rows[0].step, dueOn: rows[0].dueOn },
    ]);
  });

  it("makes no row under the ended skill where there was none", async () => {
    t.tables.student_skill72_reviews = [];
    await saveReviewRows(ME, [
      { skillId: "m-circles", step: 1, dueOn: "2026-12-29", before: null },
    ]);
    expect(t.tables.student_skill72_reviews.map((r) => r.skill_id)).toEqual(["m-circles"]);
  });
});

describe("a level saved under a skill that has ended", () => {
  it("goes down when the skill that carries on for it does, on every screen", async () => {
    t.tables.student_skill72_levels = [level("m-radians", 3)];
    expect(level72("m-circles", raw(), new Map())).toBe(3);
    await saveLevels72(ME, [{ skillId: "m-circles", level: 2, sets: 2, atRisk: false }]);
    expect(level72("m-circles", raw(), new Map())).toBe(2);
    expect((await loadLevels72(ME)).levels.get("m-circles")).toBe(2);
  });

  it("brings its set count and its risk: the higher level, the more sets, safe if either is", async () => {
    t.tables.student_skill72_levels = [level("m-radians", 3, { at_risk: true, sets: 5 })];
    expect((await readStored72Read(ME))!.get("m-circles")).toEqual({
      level: 3,
      sets: 5,
      atRisk: true,
    });
    t.tables.student_skill72_levels.push(level("m-circles", 1, { sets: 7 }));
    expect((await readStored72Read(ME))!.get("m-circles")).toEqual({
      level: 3,
      sets: 7,
      atRisk: true,
    });
    expect(atRisk72("m-circles", (await readStored72Read(ME))!)).toBe(atRisk72("m-circles", raw()));
    t.tables.student_skill72_levels[1].level = 3;
    expect((await readStored72Read(ME))!.get("m-circles")?.atRisk).toBe(false);
  });

  it("at risk there, a right answer in the Daily 10 makes it safe", async () => {
    t.tables.student_skill72_levels = [level("m-radians", 3, { at_risk: true, sets: 5 })];
    const finished = await planPlay(
      {
        id: "run-invented",
        studentId: ME,
        scope: "2026-12-27",
        form: {
          play: { mode: "daily", skills: { q1: { s: "m-circles", d: "Geometry" } } },
          sections: [],
        },
      } as never,
      [
        {
          ordinal: 0,
          questionId: "q1",
          skillId: "invented",
          sectionKey: "main",
          difficulty: 3,
          isCorrect: true,
          usedHint: false,
          seconds: 20,
        },
      ] as never,
      { streak: 1 } as never
    );
    expect(finished?.writes.levels72).toEqual([
      {
        skillId: "m-circles",
        before: { level: 3, sets: 5, atRisk: true },
        after: { level: 3, sets: 5, atRisk: false },
      },
    ]);
  });
});
