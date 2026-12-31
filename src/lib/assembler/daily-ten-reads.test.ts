import { describe, expect, it, vi } from "vitest";

/**
 * Data audit review, 2026-12-04: the Daily 10's start read every answer twice, once for the levels
 * beside it and once for the ranking. openDailyTenRun now takes the reads its caller started, and a
 * Daily 10 already saved today is handed back as it is, without reading every answer. A new day's
 * ten opens when one read fails. Every read is a stub. Invented ids only.
 */
import { CATALOG_SKILLS } from "@/data/curriculum/skill-catalog";
const m = vi.hoisted(() => ({
  saved: null as unknown,
  started: vi.fn(),
}));
vi.mock("server-only", () => ({}));
vi.mock("@/lib/student/skill-levels-server", () => ({
  startAnswerReads: m.started,
}));
// a bank of approved questions: one per catalog skill, both sections
const items = CATALOG_SKILLS.map((k, i) => ({
  id: `00000000-0000-4000-8000-${String(i + 1).padStart(12, "0")}`,
  skillId: k.id,
  section: k.subject === "math" ? "math" : "reading",
  difficulty: 3,
  family: `f${i}`,
}));
const m2 = vi.hoisted(() => ({ insertRun: vi.fn() }));
vi.mock("./run-store", () => ({
  findRunByKey: vi.fn(async () => m.saved),
  loadResponses: vi.fn(async () => []),
  answeredInRuns: vi.fn(async () => new Map()),
  insertRunOnce: async (input: unknown) => ({ run: await m2.insertRun(input), made: true }),
}));
vi.mock("./run-view", () => ({ buildView: (run: { id: string }) => ({ runId: run.id }) }));
const own = vi.hoisted(() => ({ zone: "America/Chicago" }));
vi.mock("@/lib/student/own-day", () => ({ dayZoneOf: async () => own.zone }));
vi.mock("./plan-gate", () => ({
  assertQuestionsLeft: vi.fn(async () => ({ maxDifficulty: 7, questionsLeft: null })),
}));
vi.mock("@/lib/levels/server", async (real) => ({
  ...(await real<typeof import("@/lib/levels/server")>()),
  loadStoredLevels: vi.fn(async () => {
    throw new Error("down");
  }),
}));
vi.mock("./mastery-by-skill", () => ({ masteryBySkill: vi.fn(async () => new Map()) }));
const bankItems = vi.hoisted(() => ({
  family: null as null | ((item: { section: string }) => string),
}));
vi.mock("./bank", () => ({
  loadAdmittedSample: vi.fn(async () => {
    const all = bankItems.family
      ? items.map((it) => ({ ...it, family: bankItems.family!(it) }))
      : items;
    return { items: all, snapshots: new Map(all.map((it) => [it.id, { id: it.id }])) };
  }),
  separateVariants: vi.fn((bank: unknown) => bank),
}));
const cache = vi.hoisted(() => ({ bank: null as unknown }));
vi.mock("./daily-ten-cache", () => ({ loadCachedDailyBank: vi.fn(async () => cache.bank) }));
const seen = vi.hoisted(() => ({ levels: new Map<string, number>(), tried: new Set<string>() }));
vi.mock("@/lib/play/server/levels72", () => ({ loadLevels72: vi.fn(async () => seen) }));
vi.mock("@/lib/play/server/reviews", () => ({
  loadReviewPool: vi.fn(async () => []),
  pickReviews: vi.fn(async () => []),
}));
const library = vi.hoisted(() => ({ of: (id: string) => id }));
vi.mock("@/lib/play/server/pool72", () => ({
  skills72Of: vi.fn(
    async (list: { questionId: string; catalogSkillId: string }[]) =>
      new Map(list.map((q) => [q.questionId, { id: library.of(q.catalogSkillId) }]))
  ),
}));

import { SKILLS72 } from "@/lib/skills/ids72";
import { openDailyTenRun } from "./daily-ten-run";

describe("the Daily 10's start", () => {
  it("uses the answer reads it is given, and hands back today's saved ten", async () => {
    m.saved = { id: "run-today" };
    const quiet = vi.spyOn(console, "error").mockImplementation(() => undefined);
    const reads = {
      practice: Promise.resolve([]),
      runs: Promise.resolve([]),
      saved: Promise.resolve(new Map()),
    };
    const opened = await openDailyTenRun("student", reads);
    expect(opened.run).toEqual({ id: "run-today" });
    expect(opened.view).toEqual({ runId: "run-today" });
    // no second read of every answer
    expect(m.started).not.toHaveBeenCalled();
    quiet.mockRestore();
  });

  it("with today's ten saved and no reads given, never reads every answer", async () => {
    m.saved = { id: "run-today" };
    m.started.mockClear();
    const opened = await openDailyTenRun("student");
    expect(opened.run).toEqual({ id: "run-today" });
    await new Promise((r) => setTimeout(r, 0));
    expect(m.started).not.toHaveBeenCalled();
  });

  it("a new day's ten opens when an answer read fails", async () => {
    m.saved = null;
    m2.insertRun.mockImplementation(async (r: { runKey: string }) => ({ id: "run-new", ...r }));
    const quiet = vi.spyOn(console, "error").mockImplementation(() => undefined);
    const failed = Promise.reject(new Error("a page failed"));
    const reads = {
      practice: failed,
      runs: Promise.resolve([]),
      saved: Promise.resolve(new Map()),
    };
    const opened = await openDailyTenRun("student", reads as never);
    expect(opened.run).toMatchObject({ id: "run-new" });
    expect(m2.insertRun).toHaveBeenCalledTimes(1);
    expect(quiet).toHaveBeenCalledWith(
      expect.stringContaining("could not be read"),
      "a page failed"
    );
    quiet.mockRestore();
  });

  it("never asks one Library skill twice while others are open", async () => {
    m.saved = null;
    m2.insertRun.mockReset();
    m2.insertRun.mockImplementation(async (r: { runKey: string }) => ({ id: "run-new", ...r }));
    const quiet = vi.spyOn(console, "error").mockImplementation(() => undefined);
    // the catalog skills of each section feed Library skills in pairs
    const at = new Map(CATALOG_SKILLS.map((k, i) => [k.id as string, i]));
    library.of = (id) => `${id.slice(0, 2)}-${Math.floor(at.get(id)! / 2)}`;
    const skillOf = new Map(items.map((it) => [it.id, library.of(it.skillId)]));
    for (const student of ["a", "b", "c", "d", "e", "f"])
      await openDailyTenRun(student, {
        practice: Promise.resolve([]),
        runs: Promise.resolve([]),
        saved: Promise.resolve(new Map()),
      });
    for (const [run] of m2.insertRun.mock.calls) {
      const ids = (run as { form: { sections: { questionIds: string[] }[] } }).form.sections[0]
        .questionIds;
      expect(new Set(ids.map((id) => skillOf.get(id))).size).toBe(10);
    }
    library.of = (id) => id;
    quiet.mockRestore();
  });

  it("aims by the levels the student sees, not by the older list's", async () => {
    m.saved = null;
    m2.insertRun.mockReset();
    m2.insertRun.mockImplementation(async (r: { runKey: string }) => ({ id: "run-new", ...r }));
    const quiet = vi.spyOn(console, "error").mockImplementation(() => undefined);
    // every catalog skill has a question at difficulty 2, 3, 4 and 6
    const bank = [2, 3, 4, 6].flatMap((difficulty, d) =>
      items.map((it, i) => ({
        ...it,
        id: `00000000-0000-4000-${8000 + d}-${String(i + 1).padStart(12, "0")}`,
        family: `${d}-${i}`,
        difficulty,
      }))
    );
    const difficultyOf = new Map(bank.map((it) => [it.id, it.difficulty]));
    cache.bank = { items: bank, snapshots: new Map(bank.map((it) => [it.id, { id: it.id }])) };
    // Gold on every skill in the Library; the older list, from one early miss a skill, still says New
    const practicedAt = new Date(Date.now() - 86_400_000).toISOString();
    const older = new Map(
      CATALOG_SKILLS.map((k) => [
        k.id,
        { level: 1, run: 0, answered: 1, lastPracticedAt: practicedAt },
      ])
    );
    const reads = {
      practice: Promise.resolve([]),
      runs: Promise.resolve([]),
      saved: Promise.resolve(older),
    };
    const picked = async () => {
      await openDailyTenRun("student", reads as never);
      const [run] = m2.insertRun.mock.lastCall as [
        { form: { sections: { questionIds: string[] }[] } },
      ];
      return run.form.sections[0].questionIds.map((id) => difficultyOf.get(id));
    };
    seen.levels = new Map(SKILLS72.map((s) => [s.id, 3]));
    seen.tried = new Set(SKILLS72.map((s) => s.id));
    // the question's own Library skill is not known here: the catalog skill's average speaks
    library.of = () => "";
    expect(await picked()).toEqual(Array(10).fill(6));
    seen.levels = new Map();
    // begun, with no level earned: the easiest
    expect(await picked()).toEqual(Array(10).fill(2));
    cache.bank = null;
    library.of = (id) => id;
    seen.tried = new Set();
    quiet.mockRestore();
  });

  it("is one a day by the zone kept with the account, whatever zone the phone is in (reliability A7)", async () => {
    m.saved = null;
    m2.insertRun.mockClear();
    vi.useFakeTimers({ toFake: ["Date"] });
    const reads = {
      practice: Promise.resolve([]),
      runs: Promise.resolve([]),
      saved: Promise.resolve(new Map()),
    };
    // 9 pm Central on December 11: already December 12 in Europe
    for (const at of ["2026-12-12T03:00:00Z", "2026-12-12T05:59:00Z", "2026-12-12T06:01:00Z"]) {
      vi.setSystemTime(new Date(at));
      await openDailyTenRun("student", reads);
    }
    // 10:01 pm the evening before in Los Angeles, then past midnight there
    own.zone = "America/Los_Angeles";
    for (const at of ["2026-12-12T06:01:00Z", "2026-12-12T08:01:00Z"]) {
      vi.setSystemTime(new Date(at));
      await openDailyTenRun("student", reads);
    }
    own.zone = "America/Chicago";
    vi.useRealTimers();
    expect(m2.insertRun.mock.calls.map(([r]) => (r as { runKey: string }).runKey)).toEqual([
      "daily-ten:2026-12-11",
      "daily-ten:2026-12-11",
      "daily-ten:2026-12-12",
      "daily-ten:2026-12-11",
      "daily-ten:2026-12-12",
    ]);
  });

  it("fails, never saves a short ten, when skills of a section share one question's family", async () => {
    m.saved = null;
    m2.insertRun.mockClear();
    const quiet = vi.spyOn(console, "error").mockImplementation(() => undefined);
    // every math skill holds only a copy of the same question: one math pick, not five
    bankItems.family = (it) => (it.section === "math" ? "same" : `${Math.random()}`);
    const reads = {
      practice: Promise.resolve([]),
      runs: Promise.resolve([]),
      saved: Promise.resolve(new Map()),
    };
    await expect(openDailyTenRun("student", reads)).rejects.toThrow(
      "The Daily 10 is short of questions"
    );
    expect(m2.insertRun).not.toHaveBeenCalled();
    bankItems.family = null;
    quiet.mockRestore();
  });

  it("a cached bank that would make a short ten falls back to the full read and saves ten", async () => {
    m.saved = null;
    m2.insertRun.mockReset();
    m2.insertRun.mockImplementation(async (r: { runKey: string }) => ({ id: "run-new", ...r }));
    const warn = vi.spyOn(console, "warn").mockImplementation(() => undefined);
    const quiet = vi.spyOn(console, "error").mockImplementation(() => undefined);
    // the cache's math skills all hold copies of one question: one math pick
    const copies = items.map((it) => ({
      ...it,
      family: it.section === "math" ? "same" : it.family,
    }));
    cache.bank = { items: copies, snapshots: new Map(copies.map((it) => [it.id, { id: it.id }])) };
    const reads = {
      practice: Promise.resolve([]),
      runs: Promise.resolve([]),
      saved: Promise.resolve(new Map()),
    };
    await openDailyTenRun("student", reads);
    expect(warn).toHaveBeenCalledWith("[daily 10] cache fall-over reason=short-ten");
    const saved = m2.insertRun.mock.calls[0][0] as {
      form: { sections: { questionIds: string[] }[] };
    };
    expect(saved.form.sections[0].questionIds).toHaveLength(10);
    cache.bank = null;
    warn.mockRestore();
    quiet.mockRestore();
  });
});
