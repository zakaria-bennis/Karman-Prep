// Money totals read every row (past Supabase's 1,000-row cap), and a failed read is never shown as $0
// (review finding B4, 2026-11-30).
import { beforeEach, describe, expect, it, vi } from "vitest";

const db = vi.hoisted(() => ({
  tables: {} as Record<string, unknown[]>,
  failing: null as string | null,
  saved: [] as Array<Record<string, unknown>>,
}));

vi.mock("server-only", () => ({}));

type Row = Record<string, unknown>;
/** "user\\_%" as the database reads it. */
const like = (row: Row, column: string, pattern: string) =>
  String(row[column]).startsWith(pattern.replaceAll("\\", "").replace("%", ""));

function client() {
  return {
    from(table: string) {
      const chain: Record<string, unknown> = {};
      let keep: (row: Row) => boolean = () => true;
      for (const k of ["select", "is", "gte", "in", "eq", "or", "order", "limit"])
        chain[k] = () => chain;
      const also = (test: (row: Row) => boolean) => {
        const before = keep;
        keep = (row) => before(row) && test(row);
        return chain;
      };
      chain.like = (column: string, pattern: string) => also((row) => like(row, column, pattern));
      chain.not = (column: string, _: string, pattern: string) =>
        column === "clerk_id" ? also((row) => !like(row, column, pattern)) : chain;
      const rowsOf = () => ((db.tables[table] ?? []) as Row[]).filter(keep);
      const answer = (rows: unknown[]) =>
        db.failing === table
          ? { data: null, error: { message: `${table} failed` } }
          : { data: rows, error: null };
      chain.range = (from: number, to: number) =>
        Promise.resolve(answer(rowsOf().slice(from, Math.min(to + 1, from + 1000))));
      chain.then = (ok: (v: unknown) => unknown) =>
        Promise.resolve(answer(rowsOf().slice(0, 1000))).then(ok);
      chain.insert = (row: Row) => {
        db.saved.push(row);
        return Promise.resolve({ error: null });
      };
      return chain;
    },
  };
}
vi.mock("@/lib/supabase/server", () => ({ createAdminClient: client }));
vi.mock("@/lib/school/db", () => ({ untypedAdmin: client }));

import { MARCH_PROGRAM, NEXT_PROGRAMS } from "@/lib/marketing/offer";
import { holdsAt, ledger } from "./ledger";
import { loadRevenueInput, loadRevenueOrNull } from "./load";
import { cohortPayments } from "./metrics";
import { takeRevenueSnapshot } from "./snapshot";

beforeEach(() => {
  db.failing = null;
  db.saved = [];
  db.tables = {
    subscriptions: Array.from({ length: 1500 }, (_, i) => ({
      id: `s${String(i).padStart(5, "0")}`,
      user_id: `user_${i}`,
      plan_id: "pro",
      billing_term: "monthly",
      status: "active",
      created_at: "2026-11-01T00:00:00Z",
      canceled_at: null,
      trial_end: null,
    })),
    users: Array.from({ length: 2500 }, (_, i) => ({ id: `u${i}`, clerk_id: `user_${i}` })),
  };
});

describe("loadRevenueInput", () => {
  it("reads every subscription and every student, past 1,000 rows", async () => {
    const input = await loadRevenueInput(Date.parse("2026-11-30T12:00:00Z"));
    expect(input.subs).toHaveLength(1500);
    // 2,500 students, 1,500 of them on a plan
    expect(input.freeStudents).toBe(1000);
  });
});

describe("loadRevenueOrNull", () => {
  it("gives null, not empty money, when a read fails", async () => {
    db.failing = "refunds";
    expect(await loadRevenueOrNull(Date.now())).toBeNull();
  });
  it("gives the money when every read works", async () => {
    expect((await loadRevenueOrNull(Date.now()))?.subs).toHaveLength(1500);
  });
});

describe("a sale refunded in full", () => {
  const NOW = Date.parse("2026-11-30T12:00:00Z");
  const BUYER = "11111111-aaaa-4aaa-8aaa-111111111111";
  const bought = (over: Record<string, unknown> = {}) => ({
    id: "g1",
    user_id: "user_1",
    plan_id: "private-20",
    source: "purchase",
    created_at: "2026-11-02T00:00:00Z",
    expires_at: null,
    revoked_at: "2026-11-10T00:01:00Z",
    ...over,
  });
  const back = (amount_cents: number, over: Record<string, unknown> = {}) => ({
    id: `r${amount_cents}`,
    user_id: BUYER,
    amount_cents,
    issued_at: "2026-11-10T00:00:00Z",
    reason: null,
    ...over,
  });
  const net = async () => {
    const input = await loadRevenueInput(NOW);
    const sales = ledger(input.subs, input.purchases, NOW).reduce((n, c) => n + c.amount, 0);
    return { sales, net: sales - input.refunds.reduce((n, r) => n + r.amountCents / 100, 0) };
  };
  beforeEach(() => {
    db.tables.subscriptions = [];
    db.tables.users = [{ id: BUYER, clerk_id: "user_1" }];
  });

  it("counts once in and once out: the sale stays on its day, at what came back", async () => {
    db.tables.plan_grants = [bought()];
    db.tables.refunds = [back(249500)];
    expect(await net()).toEqual({ sales: 2495, net: 0 });
    // the student holds nothing any more
    const input = await loadRevenueInput(NOW);
    expect(input.purchases.filter((p) => holdsAt(p, NOW))).toEqual([]);
    expect(input.freeStudents).toBe(1);
    // a sale made with a promotion code, refunded in two parts
    db.tables.refunds = [back(100000), back(99600, { issued_at: "2026-11-05T00:00:00Z" })];
    expect((await net()).net).toBe(0);
  });

  it("a Cohort deposit refunded is the deposit, not the whole price", async () => {
    db.tables.plan_grants = [bought({ plan_id: "cohort" })];
    db.tables.refunds = [back(9500, { user_id: null })];
    expect(await net()).toEqual({ sales: 95, net: 0 });
    expect(cohortPayments((await loadRevenueInput(NOW)).purchases, NOW).seats).toBe(0);
  });

  it("a partial refund leaves the sale whole; a paused Cohort is left out, as before", async () => {
    db.tables.plan_grants = [bought({ revoked_at: null })];
    db.tables.refunds = [back(100000)];
    expect(await net()).toEqual({ sales: 2495, net: 1495 });
    db.tables.plan_grants = [bought({ plan_id: "cohort" })];
    db.tables.refunds = [];
    expect(await net()).toEqual({ sales: 0, net: 0 });
  });
});

describe("a Cohort seat paid by deposit", () => {
  const NOW = Date.parse("2026-12-30T12:00:00Z");
  const [first] = NEXT_PROGRAMS;
  const seat = (over: Record<string, unknown> = {}) => ({
    id: "r1",
    stripe_checkout_session_id: "cs_1",
    program_id: first.id,
    payment_option: "installments",
    paid_at: "2026-12-28T12:00:00Z",
    ...over,
  });
  beforeEach(() => {
    db.tables.subscriptions = [];
    db.tables.plan_grants = [
      {
        id: "g1",
        user_id: "user_1",
        plan_id: "cohort",
        source: "purchase",
        source_ref: "cs_1",
        // the student took up the seat a day after it was paid
        created_at: "2026-12-29T00:00:00Z",
        expires_at: null,
        revoked_at: null,
      },
    ];
  });

  it("counts the deposit only, and lists the three payments still to come", async () => {
    db.tables.seat_reservations = [seat()];
    const { purchases, subs } = await loadRevenueInput(NOW);
    expect(purchases[0]).toMatchObject({
      payment: "installments",
      programId: first.id,
      createdAt: "2026-12-28T12:00:00Z",
    });
    const sales = ledger(subs, purchases, NOW).reduce((n, c) => n + c.amount, 0);
    expect(sales).toBe(MARCH_PROGRAM.depositAmount);
    const { count, amount } = MARCH_PROGRAM.installments;
    const summary = cohortPayments(purchases, NOW);
    expect(summary).toMatchObject({ onInstallments: 1, scheduled: count * amount });
    expect(summary.upcoming[0].at.slice(0, 10)).toBe(first.startDate);
  });

  it("stays not recorded when no reservation names its checkout", async () => {
    db.tables.seat_reservations = [seat({ stripe_checkout_session_id: "cs_other" })];
    expect((await loadRevenueInput(NOW)).purchases[0].payment).toBeNull();
  });
});

// Founder, 2026-12-25: Today showed $6,831 with no sale. It was the money of test accounts.
describe("made-up accounts", () => {
  const NOW = Date.parse("2026-11-30T12:00:00Z");
  const REAL_ID = "11111111-aaaa-4aaa-8aaa-111111111111";
  const TEST_ID = "22222222-bbbb-4bbb-8bbb-222222222222";
  const GONE_ID = "33333333-cccc-4ccc-8ccc-333333333333";
  const sub = (user_id: string) => ({
    id: `s-${user_id}`,
    user_id,
    plan_id: "pro",
    billing_term: "monthly",
    status: "active",
    created_at: "2026-11-01T00:00:00Z",
    canceled_at: null,
    trial_end: null,
  });
  const grant = (user_id: string) => ({
    id: `g-${user_id}`,
    user_id,
    plan_id: "cohort",
    source: "purchase",
    created_at: "2026-11-02T00:00:00Z",
    expires_at: null,
  });
  const refund = (user_id: string | null) => ({
    id: `r-${user_id}`,
    user_id,
    amount_cents: 1000,
    issued_at: "2026-11-03T00:00:00Z",
    reason: null,
  });
  const booking = (student_id: string) => ({
    id: `b-${student_id}`,
    student_id,
    tutor_id: REAL_ID,
    plan_tier: "private",
    duration_minutes: 60,
    scheduled_start: "2026-11-04T00:00:00Z",
  });
  beforeEach(() => {
    db.tables = {
      users: [
        { id: REAL_ID, clerk_id: "user_real" },
        { id: "44444444-dddd-4ddd-8ddd-444444444444", clerk_id: "user_free" },
        { id: TEST_ID, clerk_id: "test_9" },
        { id: "55555555-eeee-4eee-8eee-555555555555", clerk_id: "dev_seed_student_pro" },
      ],
      subscriptions: [sub("user_real"), sub("test_9"), sub("dev_seed_student_pro")],
      plan_grants: [grant("user_real"), grant("test_9"), grant(TEST_ID), grant(GONE_ID)],
      refunds: [refund(REAL_ID), refund(TEST_ID), refund(null)],
      bookings: [booking(REAL_ID), booking(TEST_ID)],
    };
  });

  it("are in none of the money and none of the counts", async () => {
    const input = await loadRevenueInput(NOW);
    expect(input.subs.map((s) => s.userId)).toEqual(["user_real"]);
    expect(input.refunds).toHaveLength(2);
    expect(input.bookings).toHaveLength(1);
    expect(input.freeStudents).toBe(1);
  });

  it("are told by the account's own id too, and a doubt never hides money", async () => {
    // a purchase whose account cannot be found is kept
    expect((await loadRevenueInput(NOW)).purchases.map((p) => p.userId)).toEqual([
      "user_real",
      GONE_ID,
    ]);
  });

  it("are left out of the saved monthly revenue", async () => {
    expect((await takeRevenueSnapshot(client() as never)).ok).toBe(true);
    expect(db.saved[0].active_students).toBe(1);
  });

  it("stop the saved monthly revenue when they cannot be told apart", async () => {
    db.failing = "users";
    expect((await takeRevenueSnapshot(client() as never)).ok).toBe(false);
    expect(db.saved).toEqual([]);
  });
});

describe("a Private order", () => {
  const student = (id: string, place: number, joined = false) => ({
    id,
    place,
    user_id: joined ? "u1" : null,
    joined_at: joined ? "2026-12-20T00:00:00Z" : null,
  });
  const orderRow = (over: Record<string, unknown> = {}) => ({
    id: "o1",
    pack: null,
    hours: 30,
    paid_checkout: "cs_order",
    paid_cents: 359101,
    paid_at: "2026-12-10T00:00:00Z",
    refunded_at: null,
    students: [student("s2", 1), student("s1", 0, true)],
    ...over,
  });
  it("counts hours nobody has taken yet, once, on the day they were paid", async () => {
    db.tables.plan_grants = [
      {
        ...{ id: "g1", user_id: "user_1", plan_id: "private-20", source: "purchase" },
        ...{ source_ref: "cs_order", created_at: "2026-12-20T00:00:00Z", paid_cents: 179551 },
        ...{ expires_at: null, revoked_at: null },
      },
    ];
    db.tables.private_orders = [orderRow()];
    const { purchases } = await loadRevenueInput(Date.parse("2026-12-30T00:00:00Z"));
    expect(purchases).toHaveLength(2);
    expect(purchases.reduce((n, p) => n + (p.paidCents ?? 0), 0)).toBe(359101);
    for (const p of purchases)
      expect(p).toMatchObject({ planId: "private-20", createdAt: "2026-12-10T00:00:00Z" });
  });
  it("refunded while they waited, it goes in and out", async () => {
    db.tables.private_orders = [
      orderRow({ refunded_at: "2026-12-12T00:00:00Z", students: [student("s1", 0)] }),
    ];
    const { purchases } = await loadRevenueInput(Date.parse("2026-12-30T00:00:00Z"));
    expect(purchases).toEqual([
      expect.objectContaining({ paidCents: 359101, refundedCents: 359101 }),
    ]);
  });
});
