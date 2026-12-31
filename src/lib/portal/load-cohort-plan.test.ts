// A Cohort student's own study plan (founder, 2026-12-30: "The study plan opens the day their pro membership
// unlocks"): from the day the seat opens until the first class day with homework set. Before it opens they have
// what a Free student has. Invented students.
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { SKILLS72 } from "@/lib/skills/ids72";
import { addDayKey } from "@/lib/dates/calendar-days";
import { dayKey } from "@/lib/student/streak";
import { MADE_UP, memoryStudent } from "@/test/memory-student";
import { taughtStudent } from "@/test/memory-student-taught";
import { memorySupabase } from "@/test/memory-supabase";

const state = vi.hoisted(() => ({
  db: null as unknown as { client: unknown },
  fails: null as string | null,
}));
vi.mock("server-only", () => ({}));
vi.mock("@/lib/integrations/stripe/client", () => ({ stripe: {} }));
vi.mock("@/lib/supabase/server", () => ({ createAdminClient: () => state.db.client }));
vi.mock("next/headers", () => ({ cookies: async () => ({ get: () => undefined }) }));

import { studentContextFor } from "@/lib/student/context";
import { loadPortalData, startPortalReads } from "./load";

type Row = Record<string, unknown>;
const now = Date.now();
const today = dayKey(now);
const ago = (days: number) => new Date(now - days * 86_400_000).toISOString();
const REF = "cs_test_invented";
const [TUTOR, CLASS, LATER] = ["1", "2", "3"].map((n) => `000000f0-0000-4000-8000-00000000000${n}`);

type Case = {
  /** Its first class is in this many days. */
  starts: number;
  deposit?: boolean;
  /** Sold before these terms: no row, open from the start. */
  noRow?: boolean;
  placed?: boolean;
  /** The class tutor's homework, set this many days ago. */
  homework?: number;
  refunded?: boolean;
  more?: Record<string, Row[]>;
};
const work = (setAgo: number, by = TUTOR): Row => ({
  id: "000000f0-0000-4000-8000-000000000020",
  student_user_id: MADE_UP.userId,
  assigned_by_user_id: by,
  kind: "skill_practice",
  target_id: SKILLS72[6].id,
  title: "Set by the tutor",
  note: null,
  due_on: addDayKey(today, 1),
  status: "assigned",
  completed_at: null,
  created_at: ago(setAgo),
});
const session = (id: string, cohort: string, inDays: number): Row => ({
  id,
  cohort_id: cohort,
  tutor_id: TUTOR,
  status: "scheduled",
  scheduled_start: ago(-inDays),
  scheduled_end: ago(-inDays - 0.05),
  zoom_join_url: "https://example.com/class",
  zoom_recording_url: null,
});

async function open(c: Case) {
  const base = memoryStudent({ nowMs: now, plan: "free" });
  const placed = c.placed ?? true;
  const db = memorySupabase(
    {
      ...base,
      users: [
        ...base.users,
        { id: TUTOR, clerk_id: "user_invented_tutor", role: "tutor", first_name: "Tutor" },
      ],
      plan_grants: [
        {
          id: "00000000-0000-4000-8000-0000000000d1",
          user_id: MADE_UP.clerkId,
          plan_id: "cohort",
          source: "purchase",
          source_ref: REF,
          sponsor_user_id: null,
          starts_at: ago(20),
          expires_at: null,
          revoked_at: c.refunded ? ago(1) : null,
          created_at: ago(20),
        },
      ],
      cohort_deposits: c.noRow
        ? []
        : [
            {
              checkout_session_id: REF,
              program_id: null,
              cohort_id: CLASS,
              start_day: addDayKey(today, c.starts),
              paid_at: ago(20),
              paid_in_full_at: c.deposit ? null : ago(20),
              opens_at: null,
              full_month_before: true,
            },
          ],
      cohorts: placed
        ? [
            {
              id: CLASS,
              tier: "small_group",
              tutor_user_id: TUTOR,
              sat_date: addDayKey(today, c.starts + 60),
            },
          ]
        : [],
      cohort_members: placed
        ? [{ cohort_id: CLASS, user_id: MADE_UP.userId, joined_at: ago(15), left_at: null }]
        : [],
      sessions: placed ? [session("000000f0-0000-4000-8000-000000000060", CLASS, c.starts)] : [],
      tutor_homework: c.homework === undefined ? [] : [work(c.homework)],
      ...c.more,
    } as never,
    { fails: (table) => table === state.fails }
  );
  state.db = db;
  const early = startPortalReads(MADE_UP.clerkId, now, true);
  const ctx = (await studentContextFor(MADE_UP.clerkId, false, early.onAccount))!;
  const data = await loadPortalData(ctx, early, { sittings: "none" });
  return { ctx, data, db, tasks: (data.homework?.work ?? []).filter((w) => w.task) };
}
const has = ({ data, tasks }: Awaited<ReturnType<typeof open>>) => {
  expect(data.homework?.plan).toBeDefined();
  expect(tasks.some((w) => w.from === 0)).toBe(true);
  expect(data.homework?.failed).toBeFalsy();
};
const gone = ({ data }: Awaited<ReturnType<typeof open>>) => {
  expect(data.homework?.plan).toBeUndefined();
  expect(data.homework?.work.map((w) => w.name)).toContain("Set by the tutor");
};

beforeEach(() => {
  state.fails = null;
  vi.spyOn(console, "error").mockImplementation(() => undefined);
});
afterEach(() => void vi.restoreAllMocks());

describe("before the class starts", () => {
  it("paid in full early: the seat waits, on Free", async () => {
    for (const placed of [false, true]) {
      const seen = await open({ starts: 90, placed });
      expect(seen.data.planId).toBe("free");
      expect(seen.data.cohortOpens).toMatchObject({ full: true });
      has(seen);
    }
  });

  it("paid in full the week before class: the Cohort is open, and the plan is there", async () => {
    for (const placed of [false, true]) {
      const seen = await open({ starts: 6, placed });
      expect(seen.data.planId).toBe("cohort");
      // with no class yet, Homework also says they are being matched
      expect(seen.data.placementPending).toBe(!placed);
      has(seen);
    }
  });

  it("sold before the opening dates: open from the start, with the plan", async () => {
    const seen = await open({ starts: 90, noRow: true });
    expect(seen.data.planId).toBe("cohort");
    has(seen);
  });

  it("with the deposit: on Free, then open two weeks before with the plan", async () => {
    const waits = await open({ starts: 20, deposit: true });
    expect(waits.data.planId).toBe("free");
    has(waits);
    const opened = await open({ starts: 13, deposit: true });
    expect(opened.data.planId).toBe("cohort");
    has(opened);
  });

  it("shows the class ahead and homework set early beside the plan", async () => {
    const seen = await open({ starts: 5, homework: 1 });
    has(seen);
    expect(seen.data.homework?.classes.map((c) => c.from)).toContain(5);
    expect(seen.data.homework?.work.map((w) => w.name)).toContain("Set by the tutor");
  });
});

describe("before Pro opens, exactly what a Free student has", () => {
  const startedOn = (days: number) => ({
    study_plans: [{ user_id: MADE_UP.userId, started_on: addDayKey(today, -days), focus: null }],
  });

  // one page load after another is slow on a busy machine: each day is its own test
  describe.each([
    ["in full", { starts: 90 }],
    ["with the deposit", { starts: 60, deposit: true }],
  ] as const)("%s, the same page", (_, seat) => {
    it.each([
      ["on day 1", 0],
      ["on day 4", 3],
      ["in week 5", 30],
    ] as const)("%s", async (_when, days) => {
      const free = await open({ ...seat, refunded: true, placed: false, more: startedOn(days) });
      for (const placed of [false, true]) {
        const seen = await open({ ...seat, placed, more: startedOn(days) });
        expect(seen.data.planId).toBe("free");
        expect(seen.data.homework?.weekNow).toBe(free.data.homework?.weekNow);
        expect(seen.tasks).toEqual(free.tasks);
      }
    });
  });

  it("the first days are open and the rest wait behind the trial", async () => {
    const locked = async (days: number) =>
      (await open({ starts: 90, more: startedOn(days) })).tasks
        .filter((w) => w.from === 0 && w.state !== "done" && w.task?.type !== "cards")
        .map((w) => w.task?.locked);
    expect(await locked(0)).not.toContain(true);
    expect(await locked(3)).not.toContain(false);
  });
});

describe("the day Pro opens", () => {
  const set = (day: number, n: number, done?: true) => ({
    id: `set:${SKILLS72[n].id}:${addDayKey(today, day)}`,
    type: "set",
    skillId: SKILLS72[n].id,
    since: addDayKey(today, day),
    ...(done ? { done } : {}),
  });
  /** On Free's plan for a month, with one set done and one left yesterday. */
  const month = {
    study_plans: [{ user_id: MADE_UP.userId, started_on: addDayKey(today, -30), focus: null }],
    study_plan_days: [
      {
        user_id: MADE_UP.userId,
        day: addDayKey(today, -1),
        tasks: [set(-1, 20, true), set(-1, 21)],
      },
    ],
  };
  /** The seat opened today, whenever it was paid. */
  const opened = (paidInFull: boolean) => ({
    ...month,
    cohort_deposits: [
      {
        checkout_session_id: REF,
        program_id: null,
        cohort_id: CLASS,
        start_day: addDayKey(today, 12),
        paid_at: ago(20),
        paid_in_full_at: paidInFull ? ago(20) : null,
        opens_at: `${today}T06:00:00.000Z`,
        full_month_before: true,
      },
    ],
  });

  it.each([true, false])("the plan starts fresh, all of it open (in full: %s)", async (full) => {
    const seen = await open({ starts: 12, more: opened(full) });
    expect(seen.data.planId).toBe("cohort");
    expect(seen.data.homework?.weekNow).toBe(1);
    expect(seen.tasks.some((w) => w.from >= 0)).toBe(true);
    expect(seen.tasks.every((w) => !w.task?.locked)).toBe(true);
    // what was left on Free is not carried over, and what was done still shows on its day
    const before = seen.tasks.filter((w) => w.from < 0);
    expect(before.map((w) => [w.task?.skillId, w.state])).toEqual([[SKILLS72[20].id, "done"]]);
    expect(seen.tasks.some((w) => w.task?.id === set(-1, 21).id)).toBe(false);
  });

  it("counts its weeks from the opening, not from the purchase or Free", async () => {
    const more = opened(true);
    more.cohort_deposits[0].opens_at = ago(8);
    expect((await open({ starts: 12, more })).data.homework?.weekNow).toBe(2);
  });
});

describe("once the class has started", () => {
  it("goes on until homework is set", async () => has(await open({ starts: -2 })));

  it("steps aside for the tutor's homework, set before the class or since", async () => {
    gone(await open({ starts: -2, homework: 1 }));
    gone(await open({ starts: -2, homework: 5 }));
  });

  it("keeps what was done on its day, and what was begun on today", async () => {
    const task = (n: number, done?: true) => ({
      id: `set:${SKILLS72[n].id}:${addDayKey(today, -1)}`,
      type: "set",
      skillId: SKILLS72[n].id,
      since: addDayKey(today, -1),
      ...(done ? { done } : {}),
    });
    const begun = {
      id: "000000f0-0000-4000-8000-000000000090",
      student_id: MADE_UP.clerkId,
      kind: "practice-set",
      scope: `set72:${SKILLS72[21].id}`,
      status: "in_progress",
      size: 8,
    };
    const { keptPieces } = await import("@/lib/study-plan/kept");
    const pieces = keptPieces(
      [{ day: addDayKey(today, -1), tasks: [task(20, true), task(21), task(22)] as never }],
      [],
      { [`set:${SKILLS72[21].id}`]: { answered: 3, total: 8 } },
      today
    );
    expect(pieces.map((p) => [p.task?.skillId, p.state, p.from])).toEqual([
      [SKILLS72[20].id, "done", -1],
      [begun.scope.slice("set72:".length), "todo", 0],
    ]);

    const seen = await open({
      starts: -2,
      homework: 1,
      more: {
        study_plan_days: [
          { user_id: MADE_UP.userId, day: addDayKey(today, -1), tasks: [task(20, true), task(22)] },
        ],
      },
    });
    gone(seen);
    expect(seen.tasks.map((w) => [w.task?.skillId, w.state])).toEqual([[SKILLS72[20].id, "done"]]);
  });
});

describe("the other seats", () => {
  it("refunded: back on Free, with its own plan", async () => {
    const seen = await open({ starts: 6, refunded: true });
    expect(seen.data.planId).toBe("free");
    has(seen);
  });

  it("moved to a later cohort: the plan is back, whatever the earlier class was given", async () => {
    has(
      await open({
        starts: -30,
        homework: 25,
        more: {
          cohorts: [
            {
              id: CLASS,
              tier: "small_group",
              tutor_user_id: TUTOR,
              sat_date: addDayKey(today, 30),
            },
            {
              id: LATER,
              tier: "small_group",
              tutor_user_id: TUTOR,
              sat_date: addDayKey(today, 70),
            },
          ],
          cohort_members: [
            { cohort_id: CLASS, user_id: MADE_UP.userId, joined_at: ago(50), left_at: ago(3) },
            { cohort_id: LATER, user_id: MADE_UP.userId, joined_at: ago(3), left_at: null },
          ],
          sessions: [
            session("000000f0-0000-4000-8000-000000000061", CLASS, -30),
            session("000000f0-0000-4000-8000-000000000062", LATER, 8),
          ],
        },
      })
    );
  });

  it("in a school class too: the plan before the Cohort's class, with the school's homework", async () => {
    const school = taughtStudent("school", now);
    const more = Object.fromEntries(
      ["schools", "school_classes", "school_seats", "school_assignments"].map((t) => [t, school[t]])
    );
    const before = await open({ starts: 6, more });
    expect(before.data.homework?.plan).toBeDefined();
    expect(before.data.homework?.work.some((w) => w.className)).toBe(true);
    const after = await open({ starts: -2, homework: 1, more });
    gone(after);
    expect(after.data.homework?.work.some((w) => w.className)).toBe(true);
  });

  it("says Homework did not load, and builds no plan, when the class cannot be read", async () => {
    state.fails = "cohort_homework";
    const { ctx, data } = await open({ starts: -2 });
    expect(ctx.ownPlan).toBeUndefined();
    expect(data.homework?.plan).toBeUndefined();
    expect(data.homework?.failed).toBe(true);
  });
});
