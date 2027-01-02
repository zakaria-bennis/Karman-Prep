// One person's page says what the Money page says about them, and the plan they really have. Made-up people.
import { beforeEach, describe, expect, it, vi } from "vitest";

const t = vi.hoisted(() => ({ tables: {} as Record<string, Record<string, unknown>[]> }));
vi.mock("server-only", () => ({}));
vi.mock("@/lib/supabase/server", async () => {
  const { memorySupabase } = await import("@/test/memory-supabase");
  return { createAdminClient: () => memorySupabase(t.tables).client };
});
vi.mock("@/lib/portal/exam-scores", () => ({ loadScoredExams: async () => new Map() }));

import { MARCH_PROGRAM, NEXT_PROGRAMS } from "@/lib/marketing/offer";
import { ledger } from "@/lib/admin/money/ledger";
import { loadRevenueInput } from "@/lib/admin/money/load";
import { listPeople, loadPerson } from "./people";

const NOW = Date.parse("2026-12-31T18:00:00Z");
const MAYA = "00000000-0000-4000-8000-000000000001";
const sub = (over: Record<string, unknown> = {}) => ({
  id: "s1",
  user_id: "user_maya",
  plan_id: "pro",
  billing_term: "month",
  status: "active",
  created_at: "2026-03-01T00:00:00Z",
  canceled_at: null,
  trial_end: null,
  ...over,
});
const grant = (over: Record<string, unknown> = {}) => ({
  id: "g1",
  user_id: "user_maya",
  plan_id: "cohort",
  source: "purchase",
  source_ref: "cs_1",
  sponsor_user_id: null,
  created_at: "2026-12-29T00:00:00Z",
  starts_at: "2026-12-29T00:00:00Z",
  expires_at: null,
  revoked_at: null,
  ...over,
});

beforeEach(() => {
  vi.useFakeTimers({ now: NOW, toFake: ["Date"] });
  t.tables = {
    users: [
      {
        id: MAYA,
        clerk_id: "user_maya",
        role: "student",
        email: "maya@example.invalid",
        first_name: "Maya",
        created_at: "2026-01-01T00:00:00Z",
      },
    ],
  };
  return () => vi.useRealTimers();
});
/** What the Money page's ledger holds, and what her page holds. */
const both = async () => {
  const input = await loadRevenueInput(NOW);
  const amounts = (list: { amount: number; at: number }[]) =>
    list.map((c) => [c.at, c.amount]).sort();
  return {
    money: amounts(ledger(input.subs, input.purchases, NOW)),
    hers: amounts((await loadPerson(MAYA))!.charges),
  };
};

describe("her payments", () => {
  it("stop when the plan was canceled", async () => {
    t.tables.subscriptions = [sub({ status: "canceled", canceled_at: "2026-05-01T00:00:00Z" })];
    const { money, hers } = await both();
    expect(hers).toHaveLength(2);
    expect(hers).toEqual(money);
  });
  it("are none for free days that ended unpaid", async () => {
    t.tables.subscriptions = [
      sub({
        status: "canceled",
        trial_end: "2026-03-08T00:00:00Z",
        canceled_at: "2026-03-08T00:00:01Z",
      }),
    ];
    const { money, hers } = await both();
    expect(hers).toEqual([]);
    expect(hers).toEqual(money);
  });
  it("are the deposit for a Cohort seat on payments", async () => {
    t.tables.plan_grants = [grant()];
    t.tables.seat_reservations = [
      {
        id: "r1",
        stripe_checkout_session_id: "cs_1",
        program_id: NEXT_PROGRAMS[0].id,
        payment_option: "installments",
        paid_at: "2026-12-28T12:00:00Z",
      },
    ];
    const { money, hers } = await both();
    expect(hers.map(([, amount]) => amount)).toEqual([MARCH_PROGRAM.depositAmount]);
    expect(hers).toEqual(money);
    // a seat with no checkout is named by its reservation
    t.tables.plan_grants = [grant({ source_ref: "reservation:r1" })];
    expect((await both()).hers).toEqual(hers);
  });
  it("keep a refunded sale at what came back", async () => {
    t.tables.plan_grants = [
      grant({ plan_id: "private-20", revoked_at: "2026-12-30T00:01:00Z", source_ref: "cs_2" }),
    ];
    t.tables.refunds = [
      {
        id: "f1",
        user_id: MAYA,
        amount_cents: 200000,
        issued_at: "2026-12-30T00:00:00Z",
        reason: null,
      },
    ];
    expect((await both()).hers.map(([, amount]) => amount)).toEqual([2000]);
  });
});

describe("the plan of a student on a tutor's code", () => {
  const tutorPlan = (over: Record<string, unknown> = {}) =>
    sub({
      id: "s2",
      user_id: "user_tutor",
      plan_id: "tutor-affiliate",
      created_at: "2026-12-01T00:00:00Z",
      current_period_end: "2027-01-01T00:00:00Z",
      ...over,
    });
  beforeEach(() => {
    t.tables.plan_grants = [
      grant({
        plan_id: "practice",
        source: "tutor-affiliate",
        source_ref: "code",
        sponsor_user_id: "user_tutor",
      }),
    ];
  });
  it("is the one the list shows, while the tutor's plan runs", async () => {
    t.tables.subscriptions = [tutorPlan()];
    expect((await loadPerson(MAYA))!.plan.planId).toBe("practice");
    expect((await listPeople({})).people[0].planId).toBe("practice");
  });
  it("is Free once it does not", async () => {
    t.tables.subscriptions = [
      tutorPlan({ status: "canceled", current_period_end: "2026-12-10T00:00:00Z" }),
    ];
    expect((await loadPerson(MAYA))!.plan.planId).toBe("free");
  });
});

it("the list holds everyone past a thousand, with their plans", async () => {
  const many = Array.from({ length: 1500 }, (_, i) => String(i).padStart(5, "0"));
  t.tables.users = many.map((n) => ({
    id: `u${n}`,
    clerk_id: `user_${n}`,
    role: "student",
    email: `${n}@example.invalid`,
    first_name: n,
    created_at: "2026-01-01T00:00:00Z",
  }));
  t.tables.subscriptions = many.map((n) => sub({ id: `s${n}`, user_id: `user_${n}` }));
  const { people, counts } = await listPeople({ plan: "pro" });
  expect(counts.student).toBe(1500);
  expect(people).toHaveLength(1500);
});

describe("who runs a school", () => {
  const at = (id: string, closed_at: string | null, created_at: string) => {
    t.tables.schools = [...(t.tables.schools ?? []), { id, name: `School ${id}`, closed_at }];
    t.tables.school_members = [
      ...(t.tables.school_members ?? []),
      { school_id: id, user_id: MAYA, role: "admin", created_at },
    ];
  };
  it("is called so at the first school that is open", async () => {
    at("a", "2026-12-01T00:00:00Z", "2026-01-01T00:00:00Z");
    at("b", null, "2026-02-01T00:00:00Z");
    expect((await loadPerson(MAYA))!.school).toEqual({
      name: "School b",
      admin: true,
      closed: false,
    });
    expect((await listPeople({})).people[0].plan).toBe("School administrator");
  });
  it("is no longer, once their only school is closed", async () => {
    at("a", "2026-12-01T00:00:00Z", "2026-01-01T00:00:00Z");
    expect((await loadPerson(MAYA))!.school?.closed).toBe(true);
    expect((await listPeople({})).people[0].plan).toBe("Free");
  });
});

it("a session is done once its status went to the parents, and not written up before, as Tutor pay has it", async () => {
  const at = (id: string, day: string, over: Record<string, unknown> = {}) => ({
    id,
    student_id: MAYA,
    tutor_id: "t",
    cohort_id: null,
    scheduled_start: `2026-12-${day}T23:00:00Z`,
    duration_minutes: 60,
    status: "scheduled",
    recap_email_sent: false,
    ...over,
  });
  // sending the status leaves the booking itself "scheduled" (lib/tutor-portal/status-server.ts)
  t.tables.bookings = [
    at("sent", "20", { recap_email_sent: true }),
    at("unsent", "19"),
    at("held", "18", { status: "completed" }),
    at("off", "17", { status: "cancelled" }),
  ];
  const { sessions } = (await loadPerson(MAYA))!;
  expect(Object.fromEntries(sessions.map((s) => [s.id, s.status]))).toEqual({
    sent: "completed",
    unsent: "late",
    held: "late",
    off: "cancelled",
  });
});

it("names who a tutor teaches and when, the nearest first, and their classes", async () => {
  const LIAM = "33333333-3333-4333-8333-333333333333";
  const TIA = "44444444-4444-4444-8444-444444444444";
  const CLASS = "55555555-5555-4555-8555-555555555555";
  const user = (id: string, role: string, email: string) => ({
    id,
    clerk_id: id,
    role,
    first_name: role === "tutor" ? "Tia" : "Liam",
    last_name: "Chen",
    email,
  });
  const HOUR = 3_600_000;
  const at = (hours: number) => new Date(Date.now() + hours * HOUR).toISOString();
  const one = (id: string, hours: number, rest: object) => ({
    id,
    scheduled_start: at(hours),
    scheduled_end: at(hours + 1),
    status: "scheduled",
    ...rest,
  });
  const booked = (id: string, hours: number, student_id: string) =>
    one(id, hours, { tutor_id: TIA, student_id, cohort_id: null, duration_minutes: 60 });
  t.tables.users = [
    user(TIA, "tutor", "tia@example.com"),
    user(MAYA, "student", "liam1@example.com"),
    user(LIAM, "student", "liam2@example.com"),
  ];
  const twice = { tutor_user_id: TIA, student_user_id: MAYA, ended_at: null };
  t.tables.tutor_assignments = [twice, twice];
  t.tables.cohorts = [
    { id: CLASS, name: "Fall Cohort", status: "forming", tutor_user_id: TIA, created_at: at(-99) },
  ];
  t.tables.bookings = [booked("far", 99, MAYA), booked("near", 2, LIAM), booked("old", -50, MAYA)];
  t.tables.sessions = [one("class", 26, { tutor_id: TIA, cohort_id: CLASS })];
  const p = (await loadPerson(TIA))!;
  expect(p.sessions.map((s) => [s.id, s.who?.name, s.over])).toEqual([
    ["near", "Liam Chen, liam2@example.com", false],
    ["class", "Fall Cohort", false],
    ["far", "Liam Chen, liam1@example.com", false],
    ["old", "Liam Chen, liam1@example.com", true],
  ]);
  expect(p.teaches).toEqual([{ id: CLASS, name: "Fall Cohort", satDate: null }]);
  expect(p.students).toHaveLength(1);
});
