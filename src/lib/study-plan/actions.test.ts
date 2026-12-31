// What a page may say is done, over a stand-in for the day's row.
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

const { row } = vi.hoisted(() => ({
  row: {
    day: "2026-12-22",
    tasks: null as { id: string; type?: string; done?: boolean; doneOn?: string }[] | null,
  },
}));
vi.mock("server-only", () => ({}));
vi.mock("@/lib/auth/dev-auth", () => ({ safeAuth: async () => ({ userId: "c" }) }));
vi.mock("@/lib/supabase/queries/admin", () => ({
  resolveEffectiveClerkId: async () => ({ clerkId: "c", isImpersonating: false }),
}));
vi.mock("@/lib/school/db", () => ({
  untypedAdmin: () => ({
    from: (table: string) => {
      const q = {
        select: () => q,
        eq: () => q,
        lte: () => q,
        order: () => q,
        limit: () => q,
        update: ({ tasks }: { tasks: typeof row.tasks }) => {
          row.tasks = tasks;
          return q;
        },
        maybeSingle: async () => ({
          data: table === "users" ? { id: "u" } : row.tasks && { ...row },
        }),
        then: (ok: (r: unknown) => unknown) => ok({ error: null }),
      };
      return q;
    },
  }),
}));
import { planTaskDoneAction } from "./actions";

const TODAY = "2026-12-22";
const own = { id: `set:m-percentages:${TODAY}` };
beforeEach(() => {
  vi.useFakeTimers({ toFake: ["Date"], now: Date.parse("2026-12-22T18:00:00Z") });
  row.day = TODAY;
  row.tasks = [own];
});

afterEach(() => {
  vi.useRealTimers();
});

describe("a task of a day to come, done today", () => {
  it("joins today's list: a lesson done by its mark, a set still by its run", async () => {
    expect(await planTaskDoneAction({ taskId: "lesson:rw-main-idea:2026-12-23" })).toEqual({
      ok: true,
    });
    expect(await planTaskDoneAction({ taskId: "set:m-circles:2026-12-24" })).toEqual({ ok: true });
    expect(row.tasks).toMatchObject([
      own,
      { id: `lesson:rw-main-idea:${TODAY}`, since: TODAY, done: true },
      { id: `set:m-circles:${TODAY}`, since: TODAY },
    ]);
    expect(row.tasks![2].done).toBeUndefined();
  });

  it("is listed once, and a time trial keeps its skills", async () => {
    const trial = { taskId: "trial:m-circles:2026-12-23", skills: ["m-circles", "m-percentages"] };
    await planTaskDoneAction(trial);
    await planTaskDoneAction(trial);
    expect(row.tasks).toHaveLength(2);
    expect(row.tasks![1]).toMatchObject({ skills: trial.skills });
  });

  it("is refused for a skill there is not, a day too far off, and a full row", async () => {
    for (const taskId of [
      "set:m-nothing:2026-12-23",
      "set:m-circles:2027-02-01",
      "cards:m-circles:2026-12-23",
    ])
      expect(await planTaskDoneAction({ taskId })).toEqual({ ok: false });
    row.tasks = Array.from({ length: 12 }, (_, i) => ({ id: `${i}` }));
    expect(await planTaskDoneAction({ taskId: "set:m-circles:2026-12-23" })).toEqual({ ok: false });
    expect(row.tasks).toHaveLength(12);
  });

  it("never marks a set on today's own list: its run does", async () => {
    expect(await planTaskDoneAction({ taskId: own.id })).toEqual({ ok: false });
    expect(row.tasks).toEqual([own]);
  });
});

describe("a lesson or a pack finished past midnight, on a page left open", () => {
  const lesson = { id: `lesson:m-circles:${TODAY}`, type: "lesson" };
  it("is done on the last list there is, with the day it was finished", async () => {
    row.tasks = [own, lesson];
    // 12:06 am Central on the 23rd: the new day has no list yet
    vi.setSystemTime(Date.parse("2026-12-23T06:06:00Z"));
    expect(await planTaskDoneAction({ taskId: lesson.id })).toEqual({ ok: true });
    expect(row.tasks).toEqual([
      own,
      { ...lesson, done: true, doneAt: "2026-12-23T06:06:00.000Z", doneOn: "2026-12-23" },
    ]);
    // said again by a second tab a day later: the first day stands
    vi.setSystemTime(Date.parse("2026-12-24T18:00:00Z"));
    expect(await planTaskDoneAction({ taskId: lesson.id })).toEqual({ ok: true });
    expect(row.tasks![1].doneOn).toBe("2026-12-23");
  });

  it("needs no day of its own before midnight", async () => {
    row.tasks = [lesson];
    vi.setSystemTime(Date.parse("2026-12-23T05:59:00Z"));
    await planTaskDoneAction({ taskId: lesson.id });
    expect(row.tasks).toEqual([{ ...lesson, done: true, doneAt: "2026-12-23T05:59:00.000Z" }]);
  });
});
