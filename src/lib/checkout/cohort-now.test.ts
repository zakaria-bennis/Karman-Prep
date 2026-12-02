import { beforeEach, describe, expect, it, vi } from "vitest";

/** HIGH A: "on the Cohort now" is the rule; anyone who was ever on it is not barred for life. */
const m = vi.hoisted(() => ({
  planIds: [] as string[],
  users: [] as Record<string, unknown>[],
  seats: [] as Record<string, unknown>[],
  grants: [] as Record<string, unknown>[],
  refunds: [] as Record<string, unknown>[],
  members: [] as Record<string, unknown>[],
}));

vi.mock("server-only", () => ({}));
vi.mock("@/lib/plans", () => ({ getPlan: async () => ({ planIds: m.planIds }) }));

/** Rows of a table, filtered by the calls made on it. */
function table(name: string) {
  const source = () =>
    ({
      users: m.users,
      seat_reservations: m.seats,
      plan_grants: m.grants,
      refunds: m.refunds,
      cohort_members: m.members,
    })[name] ?? [];
  const where: ((r: Record<string, unknown>) => boolean)[] = [];
  const rows = () => source().filter((r) => where.every((w) => w(r)));
  const q = {
    select: () => q,
    limit: () => q,
    eq: (c: string, v: unknown) => (where.push((r) => r[c] === v), q),
    in: (c: string, vs: unknown[]) => (where.push((r) => vs.includes(r[c])), q),
    is: (c: string, v: unknown) => (where.push((r) => (r[c] ?? null) === v), q),
    not: (c: string, _op: string, v: unknown) => (where.push((r) => (r[c] ?? null) !== v), q),
    gte: (c: string, v: string) => (where.push((r) => String(r[c]) >= v), q),
    maybeSingle: async () => ({ data: rows()[0] ?? null, error: null }),
    then: (done: (v: unknown) => unknown) => done({ data: rows(), error: null }),
  };
  return q;
}
vi.mock("@/lib/supabase/server", () => ({ createAdminClient: () => ({ from: table }) }));

import { holdsCohort } from "./cohort-now";

const STUDENT = "user_1";
const NOW = new Date("2026-12-02T12:00:00Z");
const cohort = (over: Record<string, unknown> = {}) => ({
  status: "active",
  sat_date: "2027-03-13",
  ended_at: null,
  archived_at: null,
  ...over,
});

beforeEach(() => {
  m.planIds = [];
  m.users = [{ id: "uuid-1", clerk_id: STUDENT, sat_test_date: "2027-03-13" }];
  m.seats = [];
  m.grants = [];
  m.refunds = [];
  m.members = [];
});

describe("refused: on the Cohort now", () => {
  it("a Cohort plan in force", async () => {
    m.planIds = ["cohort"];
    expect(await holdsCohort(STUDENT, NOW)).toBe(true);
  });

  it("paused for a failed installment: the grant revoked, no refund", async () => {
    m.grants = [
      {
        user_id: STUDENT,
        plan_id: "cohort",
        created_at: "2026-11-01T00:00:00Z",
        revoked_at: "2026-11-20T00:00:00Z",
      },
    ];
    expect(await holdsCohort(STUDENT, NOW)).toBe(true);
  });

  it("a paid, clearing or placed seat for a cohort not started yet", async () => {
    for (const status of ["paid", "clearing", "placed"]) {
      m.seats = [{ clerk_user_id: STUDENT, status, program_id: "cohort-march-2027" }];
      expect(await holdsCohort(STUDENT, NOW)).toBe(true);
    }
  });

  it("a class membership in a cohort that has not ended", async () => {
    m.members = [{ user_id: "uuid-1", left_at: null, cohort: cohort() }];
    expect(await holdsCohort(STUDENT, NOW)).toBe(true);
  });
});

describe("may buy: not on the Cohort now", () => {
  it("someone with no sign of the Cohort", async () => {
    expect(await holdsCohort(STUDENT, NOW)).toBe(false);
  });

  it("a refunded seat: grant revoked with a refund recorded, reservation cancelled", async () => {
    m.grants = [
      {
        user_id: STUDENT,
        plan_id: "cohort",
        created_at: "2026-11-01T00:00:00Z",
        revoked_at: "2026-11-20T00:00:00Z",
      },
    ];
    m.refunds = [{ id: "r1", user_id: "uuid-1", issued_at: "2026-11-20T00:00:00Z" }];
    m.seats = [{ clerk_user_id: STUDENT, status: "cancelled", program_id: "cohort-march-2027" }];
    expect(await holdsCohort(STUDENT, NOW)).toBe(false);
  });

  it("a finished cohort: its seat's program is over, its class ended", async () => {
    const after = new Date("2027-04-01T12:00:00Z");
    m.users = [{ id: "uuid-1", clerk_id: STUDENT, sat_test_date: null }];
    m.seats = [{ clerk_user_id: STUDENT, status: "placed", program_id: "cohort-march-2027" }];
    m.members = [{ user_id: "uuid-1", left_at: null, cohort: cohort({ sat_date: "2027-03-13" }) }];
    expect(await holdsCohort(STUDENT, after)).toBe(false);
    for (const over of [
      { status: "completed" },
      { ended_at: "2026-11-01" },
      { archived_at: "2026-11-01" },
    ]) {
      m.seats = [];
      m.members = [{ user_id: "uuid-1", left_at: null, cohort: cohort(over) }];
      expect(await holdsCohort(STUDENT, NOW)).toBe(false);
    }
  });

  it("a student who left the class", async () => {
    m.members = [{ user_id: "uuid-1", left_at: "2026-10-01T00:00:00Z", cohort: cohort() }];
    expect(await holdsCohort(STUDENT, NOW)).toBe(false);
  });

  it("a paused grant whose SAT has passed no longer counts", async () => {
    m.users = [{ id: "uuid-1", clerk_id: STUDENT, sat_test_date: "2026-11-07" }];
    m.grants = [
      {
        user_id: STUDENT,
        plan_id: "cohort",
        created_at: "2026-09-01T00:00:00Z",
        revoked_at: "2026-10-20T00:00:00Z",
      },
    ];
    expect(await holdsCohort(STUDENT, NOW)).toBe(false);
  });
});
