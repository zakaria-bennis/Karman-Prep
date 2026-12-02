import { beforeEach, describe, expect, it, vi } from "vitest";

/** Classes, "To place": every Cohort student waiting for the founder to place them. */
const m = vi.hoisted(() => ({
  tables: {} as Record<string, Record<string, unknown>[]>,
}));

vi.mock("server-only", () => ({}));
vi.mock("@/lib/progress-glance/server", () => ({ loadScoreHistory: vi.fn() }));

function table(name: string) {
  const where: ((r: Record<string, unknown>) => boolean)[] = [];
  const rowsOf = () => (m.tables[name] ?? []).filter((r) => where.every((w) => w(r)));
  const q = {
    select: () => q,
    order: () => q,
    eq: (c: string, v: unknown) => (where.push((r) => r[c] === v), q),
    in: (c: string, vs: unknown[]) => (where.push((r) => vs.includes(r[c])), q),
    is: (c: string, v: unknown) => (where.push((r) => (r[c] ?? null) === v), q),
    not: (c: string, _op: string, v: unknown) => (where.push((r) => (r[c] ?? null) !== v), q),
    then: (done: (v: unknown) => unknown) => done({ data: rowsOf(), error: null }),
  };
  return q;
}
vi.mock("@/lib/supabase/server", () => ({ createAdminClient: () => ({ from: table }) }));

import { seatsToPlace } from "./classes";

const user = (n: number, sat: string | null = "2027-03-13") => ({
  id: `uuid-${n}`,
  clerk_id: `user_${n}`,
  first_name: `Student${n}`,
  last_name: "Test",
  email: null,
  sat_test_date: sat,
});
const running = { status: "active", sat_date: "2027-03-13", ended_at: null, archived_at: null };

beforeEach(() => {
  m.tables = {
    seat_reservations: [],
    plan_grants: [],
    users: [],
    cohort_members: [],
  };
});

describe("To place", () => {
  it("lists a Cohort plan with no reservation and no class (a signed-in checkout, an admin grant)", async () => {
    m.tables.plan_grants = [
      {
        id: "g1",
        user_id: "user_1",
        plan_id: "cohort",
        source: "purchase",
        created_at: "2026-12-01",
        revoked_at: null,
      },
      {
        id: "g2",
        user_id: "user_2",
        plan_id: "cohort",
        source: "admin",
        created_at: "2026-12-01",
        revoked_at: null,
      },
    ];
    m.tables.users = [user(1), user(2)];
    const list = await seatsToPlace();
    expect(list.map((s) => s.id)).toEqual(["grant:g1", "grant:g2"]);
    expect(list[0]).toMatchObject({ userId: "uuid-1", paidAt: "2026-12-01" });
    expect(list[1]).toMatchObject({ userId: "uuid-2", paidAt: null });
  });

  it("leaves out a student already in a running class, one with a reserved seat, and an ended plan", async () => {
    m.tables.plan_grants = [
      {
        id: "g1",
        user_id: "user_1",
        plan_id: "cohort",
        source: "purchase",
        created_at: "2026-12-01",
        revoked_at: null,
      },
      {
        id: "g3",
        user_id: "user_3",
        plan_id: "cohort",
        source: "purchase",
        created_at: "2026-12-01",
        revoked_at: null,
      },
      {
        id: "g4",
        user_id: "user_4",
        plan_id: "cohort",
        source: "purchase",
        created_at: "2026-12-01",
        revoked_at: null,
      },
      {
        id: "g5",
        user_id: "user_5",
        plan_id: "cohort",
        source: "admin",
        created_at: "2026-12-01",
        revoked_at: "2026-12-02",
      },
    ];
    m.tables.users = [user(1), user(3), user(4, "2026-11-07"), user(5)];
    m.tables.cohort_members = [{ user_id: "uuid-1", left_at: null, cohort: running }];
    m.tables.seat_reservations = [{ clerk_user_id: "user_3", status: "placed" }];
    expect(await seatsToPlace()).toEqual([]);
  });

  it("lists a student whose only class has ended", async () => {
    m.tables.plan_grants = [
      {
        id: "g1",
        user_id: "user_1",
        plan_id: "cohort",
        source: "purchase",
        created_at: "2026-12-01",
        revoked_at: null,
      },
    ];
    m.tables.users = [user(1)];
    m.tables.cohort_members = [
      { user_id: "uuid-1", left_at: null, cohort: { ...running, status: "completed" } },
    ];
    expect((await seatsToPlace()).map((s) => s.id)).toEqual(["grant:g1"]);
  });
});
