// A student on an outside tutor's code finds the homework their tutor set: Homework is in the menu for as long as
// the tutor teaches them (the code's seat, by the plans' own rule), and while anything is still open after. Read
// through the portal's real loaders. Invented students.
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { addDayKey } from "@/lib/dates/calendar-days";
import { SKILLS72 } from "@/lib/skills/ids72";
import { dayKey } from "@/lib/student/streak";
import { MADE_UP, memoryStudent } from "@/test/memory-student";
import { taughtStudent } from "@/test/memory-student-taught";
import { memorySupabase } from "@/test/memory-supabase";

const state = vi.hoisted(() => ({ db: null as unknown as { client: unknown } }));
vi.mock("server-only", () => ({}));
vi.mock("@/lib/integrations/stripe/client", () => ({ stripe: {} }));
vi.mock("@/lib/supabase/server", () => ({ createAdminClient: () => state.db.client }));
vi.mock("next/headers", () => ({ cookies: async () => ({ get: () => undefined }) }));

import { studentContextFor } from "@/lib/student/context";
import { menuOf, TODAY_MENU } from "@/app/dashboard/student/_portal/plans";
import { loadPortalData, startPortalReads } from "./load";

const now = Date.now();
const today = dayKey(now);
const ago = (days: number) => new Date(now - days * 86_400_000).toISOString();
const TUTOR = { id: "000000f0-0000-4000-8000-000000000001", clerk: "user_invented_outside" };

type Own = "practice" | "pro" | "free";
/** `code`: on the tutor's code. `plan`: the tutor's own plan. `due`: days until each piece of theirs is due. */
function student(
  own: Own,
  { code = true, plan = "active", due = [] as number[], status = "assigned" } = {}
) {
  const base = memoryStudent({ nowMs: now, plan: own });
  return {
    ...base,
    users: [
      ...base.users,
      { id: TUTOR.id, clerk_id: TUTOR.clerk, role: "affiliate_tutor", first_name: "Tutor" },
    ],
    subscriptions: [
      ...(own === "pro" ? base.subscriptions : []),
      {
        user_id: TUTOR.clerk,
        plan_id: "tutor-affiliate",
        status: plan,
        stripe_subscription_id: "sub_invented_tutor",
        billing_term: "month",
        created_at: ago(200),
        current_period_end: ago(plan === "active" ? -20 : 5),
      },
    ],
    plan_grants: [
      {
        id: "000000f0-0000-4000-8000-000000000003",
        user_id: MADE_UP.clerkId,
        plan_id: "practice",
        source: "tutor-affiliate",
        source_ref: "invented",
        sponsor_user_id: TUTOR.clerk,
        starts_at: ago(30),
        expires_at: null,
        revoked_at: code ? null : ago(1),
        created_at: ago(30),
      },
    ],
    tutor_homework: due.map((days, i) => ({
      id: `000000f0-0000-4000-8000-0000000000${20 + i}`,
      student_user_id: MADE_UP.userId,
      assigned_by_user_id: TUTOR.id,
      kind: "skill_practice",
      target_id: SKILLS72[4].id,
      title: "Invented practice",
      note: null,
      due_on: addDayKey(today, days),
      status,
      completed_at: status === "completed" ? ago(0) : null,
      created_at: ago(0),
    })),
  };
}

async function open(tables: Record<string, unknown[]>) {
  const db = memorySupabase(tables as never);
  state.db = db;
  const early = startPortalReads(MADE_UP.clerkId, now, true);
  const ctx = (await studentContextFor(MADE_UP.clerkId, false, early.onAccount))!;
  const data = await loadPortalData(ctx, early, { sittings: "none" });
  const planned = Boolean(data.homework?.plan);
  const menu = menuOf(data.plan, data.givenWork, planned, data.inClass, false, data.outsideTutor);
  return { ctx, data, menu };
}
beforeEach(() => void vi.spyOn(console, "error").mockImplementation(() => undefined));
afterEach(() => void vi.restoreAllMocks());

describe("Homework for an outside tutor's student", () => {
  it("is in the menu and opens first while something is due", async () => {
    const { data, menu } = await open(student("practice", { due: [2] }));
    expect(data.outsideTutor).toEqual({ due: true });
    expect(data.homework?.work.map((w) => w.name)).toContain("Invented practice");
    expect(menu.rail[0]).toBe("homework");
    expect(menu.bar[0]).toBe("homework");
    expect(menu.home).toBe("homework");
  });

  it.each([
    ["nothing set", {}],
    ["all of it done", { due: [2], status: "completed" }],
    ["only a piece missed long ago", { due: [-30] }],
  ])("stays in the menu with %s, and they open where they did", async (_, work) => {
    const { data, menu } = await open(student("practice", work));
    expect(data.outsideTutor).toEqual({ due: false });
    expect(data.homework).not.toBeNull();
    expect(menu.rail).toContain("homework");
    expect(menu.home).toBe("library");
  });

  it.each([
    ["the student left the code", { code: false }],
    ["the tutor's plan ended", { plan: "canceled" }],
  ])("when %s, stays only while homework is open", async (_, gone) => {
    const left = await open(student("free", { ...gone, due: [2] }));
    expect(left.ctx.onCode).toBeUndefined();
    expect(left.menu.rail).toContain("homework");
    expect(left.menu.home).toBe("homework");
    const none = await open(student("free", gone));
    expect(none.data.outsideTutor).toBeUndefined();
    expect(none.menu).toBe(menuOf("practice", false, true));
  });

  it("is on Today for a student who pays for Pro, whose study plan goes on", async () => {
    const { ctx, data, menu } = await open(student("pro", { due: [0] }));
    expect(ctx).toMatchObject({ onCode: true, ownPlan: true });
    expect(data.homework?.plan).toBeDefined();
    expect(data.homework?.work.map((w) => w.name)).toContain("Invented practice");
    expect(menu).toBe(menuOf("practice", false, true));
  });
});

describe("where their Pro comes from", () => {
  it("is known only for one on the tutor's code with no better plan", async () => {
    expect((await open(student("practice"))).data.proFromTutor).toBe(true);
    for (const own of ["pro", "free"] as const)
      expect((await open(student(own, { code: false }))).data.proFromTutor).toBeUndefined();
    // on the code, with a Pro of their own beside it
    expect((await open(student("pro"))).data.proFromTutor).toBeUndefined();
    // a school's Pro is not a tutor's
    const school = await open(taughtStudent("school", now));
    expect(school.data.planId).toBe("practice");
    expect(school.data.proFromTutor).toBeUndefined();
  });
});

describe("everyone else", () => {
  it.each(["pro", "free"] as const)("%s with no tutor is as before", async (plan) => {
    const { ctx, data, menu } = await open(memoryStudent({ nowMs: now, plan }));
    expect(ctx.hasTutor).toBe(false);
    expect(data).toMatchObject({ givenWork: false });
    expect(data.outsideTutor).toBeUndefined();
    expect(menu).toBe(menuOf("practice", false, true));
  });

  it("a cohort student is as before", async () => {
    const { data, menu } = await open(taughtStudent("cohort", now));
    expect(data.outsideTutor).toBeUndefined();
    expect(data.homework?.plan).toBeUndefined();
    expect(menu).toBe(menuOf("cohort", data.givenWork));
  });
});

describe("a school class's student has the daily plan, with the homework on top (founder, 2026-12-30)", () => {
  const school = (own: Own) => {
    const tables = taughtStudent("school", now);
    const base = memoryStudent({ nowMs: now, plan: own });
    return {
      ...tables,
      ...(own === "pro" ? { subscriptions: base.subscriptions } : {}),
      ...(own === "free" ? { plan_grants: [] } : {}),
    } as Record<string, unknown[]>;
  };
  it.each(["practice", "pro", "free"] as const)("on %s", async (own) => {
    const { ctx, data, menu } = await open(school(own));
    expect(ctx.plan.id).toBe(own);
    expect(ctx.ownPlan).toBe(true);
    expect(data.homework?.plan).toBeDefined();
    expect(menu).toBe(TODAY_MENU);
    const today = data.homework!.work.filter((w) => w.from === 0 && w.state !== "done");
    const last = today.map((w) => !!w.className).lastIndexOf(true);
    expect(last).toBeGreaterThanOrEqual(0);
    expect(today.slice(0, last + 1).every((w) => w.className)).toBe(true);
  });
  it("but not in a Cohort too, whose class leads", async () => {
    const both = taughtStudent("cohort", now);
    const { ctx, data } = await open({
      ...both,
      schools: taughtStudent("school", now).schools,
      school_classes: taughtStudent("school", now).school_classes,
      school_seats: taughtStudent("school", now).school_seats,
    });
    expect(ctx.ownPlan).toBeUndefined();
    expect(data.homework?.plan).toBeUndefined();
  });
  it("hears of the school's end on the school's Pro alone", async () => {
    const ending = (own: Own, closed_at: string | null = null) => {
      const tables = school(own);
      const terms = { id: "s1", free_until: addDayKey(today, 20), closed_at };
      return open({
        ...tables,
        schools: [terms],
        school_classes: tables.school_classes.map((c) => ({ ...(c as object), school_id: "s1" })),
      });
    };
    const day = addDayKey(today, 20);
    expect((await ending("practice")).data.schoolEnding).toEqual({
      day,
      key: `${day}:month`,
    });
    expect((await ending("pro")).data.schoolEnding).toBeNull();
    expect((await ending("practice", "2026-12-01T00:00:00Z")).data.schoolEnding).toBeNull();
  });
});
