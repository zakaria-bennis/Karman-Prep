import { beforeEach, describe, expect, it, vi } from "vitest";

/** HIGH A: "on the Cohort now" is the rule; anyone who was ever on it is not barred for life. */
const m = vi.hoisted(() => ({
  planIds: [] as string[],
  /** How the plans above were come by: bought, or given by an admin. */
  kind: "purchase",
  /** The Cohort's own SAT as the plan source finds it (cohort-sat.ts); null when not known. */
  cohortSat: null as string | null,
  users: [] as Record<string, unknown>[],
  seats: [] as Record<string, unknown>[],
  grants: [] as Record<string, unknown>[],
  members: [] as Record<string, unknown>[],
  links: [] as Record<string, unknown>[],
  /** Stripe: money given back on each checkout's charge (cents); a missing key is unknown to Stripe */
  refundedOn: {} as Record<string, number>,
  /** Stripe: a seat's own checkout, by id */
  sessions: {} as Record<string, Record<string, unknown>>,
}));

vi.mock("server-only", () => ({}));
vi.mock("@/lib/integrations/stripe/client", () => ({
  stripe: {
    checkout: {
      sessions: {
        retrieve: async (id: string) => {
          if (id in m.sessions) return { id, ...m.sessions[id] };
          if (!(id in m.refundedOn))
            throw Object.assign(new Error("No such checkout"), { code: "resource_missing" });
          return {
            id,
            payment_intent: {
              id: "pi_x",
              latest_charge: {
                amount: 99500,
                amount_refunded: m.refundedOn[id],
                refunded: m.refundedOn[id] >= 99500,
              },
            },
          };
        },
      },
    },
  },
}));
vi.mock("@/lib/plans", () => ({
  getPlan: async () => ({
    planIds: m.planIds,
    sources: m.planIds.map((planId) => ({ planId, kind: m.kind })),
  }),
  supabasePlanDataSource: () => ({
    cohortSats: async () => ({ classDays: m.cohortSat ? [m.cohortSat] : [], seatDays: {} }),
  }),
}));
const alert = vi.hoisted(() => vi.fn(async () => {}));
vi.mock("@/lib/billing/alerts", () => ({ alertUntilSent: alert }));

/** Rows of a table, filtered by the calls made on it. */
function table(name: string) {
  const source = () =>
    ({
      users: m.users,
      seat_reservations: m.seats,
      plan_grants: m.grants,
      cohort_members: m.members,
      parent_student_links: m.links,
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
    ilike: (c: string, v: string) => (
      where.push(
        (r) => String(r[c] ?? "").toLowerCase() === v.replace(/\\(.)/g, "$1").toLowerCase()
      ),
      q
    ),
    maybeSingle: async () => ({ data: rows()[0] ?? null, error: null }),
    then: (done: (v: unknown) => unknown) => done({ data: rows(), error: null }),
  };
  return q;
}
vi.mock("@/lib/supabase/server", () => ({ createAdminClient: () => ({ from: table }) }));

import { boughtCohort, holdsCohort } from "./cohort-now";

const STUDENT = "user_1";
const NOW = new Date("2026-12-02T12:00:00Z");
const cohort = (over: Record<string, unknown> = {}) => ({
  tier: "small_group",
  status: "active",
  sat_date: "2027-03-13",
  ended_at: null,
  archived_at: null,
  ...over,
});

beforeEach(() => {
  m.planIds = [];
  m.kind = "purchase";
  m.cohortSat = null;
  m.users = [
    {
      ...{ id: "uuid-1", clerk_id: STUDENT, first_name: "Ava" },
      ...{ sat_test_date: "2027-03-13", email: "ava@example.test" },
    },
  ];
  m.links = [];
  m.seats = [];
  m.grants = [];
  m.members = [];
  m.refundedOn = { cs_seat: 0 };
  m.sessions = {};
});

/** A seat the student started, its checkout made recently. */
const started = (over: Record<string, unknown> = {}) => ({
  id: "seat-1",
  clerk_user_id: null,
  status: "started",
  program_id: "cohort-march-2027",
  stripe_checkout_session_id: "cs_bank",
  updated_at: "2026-11-30T00:00:00Z",
  "details->>buyer": STUDENT,
  ...over,
});
const bankSession = (pi: string, over: Record<string, unknown> = {}) => ({
  status: "complete",
  payment_status: "unpaid",
  metadata: { reservationId: "seat-1" },
  payment_intent: { id: "pi_bank", status: pi },
  ...over,
});

describe("a Cohort seat already paid for", () => {
  it("bought, reserved on the site, or paused for a failed installment", async () => {
    m.planIds = ["cohort"];
    expect(await boughtCohort(STUDENT, NOW)).toBe(true);
    m.planIds = [];
    m.seats = [{ clerk_user_id: STUDENT, status: "placed", program_id: "cohort-march-2027" }];
    expect(await boughtCohort(STUDENT, NOW)).toBe(true);
    m.seats = [];
    m.grants = [
      {
        user_id: STUDENT,
        plan_id: "cohort",
        source: "purchase",
        source_ref: "cs_seat",
        revoked_at: "2026-11-20T00:00:00Z",
      },
    ];
    expect(await boughtCohort(STUDENT, NOW)).toBe(true);
    m.refundedOn = { cs_seat: 99500 };
    expect(await boughtCohort(STUDENT, NOW)).toBe(false);
  });

  it("not a place in the class, or a plan, that the founder gave by hand", async () => {
    m.planIds = ["cohort"];
    m.kind = "admin";
    m.members = [{ user_id: "uuid-1", left_at: null, cohort: cohort() }];
    expect(await holdsCohort(STUDENT, NOW)).toBe(true);
    expect(await boughtCohort(STUDENT, NOW)).toBe(false);
  });
});

describe("refused: on the Cohort now", () => {
  it("a Cohort plan in force", async () => {
    m.planIds = ["cohort"];
    expect(await holdsCohort(STUDENT, NOW)).toBe(true);
  });

  it("paused for a failed installment: the purchase grant revoked, nothing refunded on its checkout", async () => {
    m.grants = [
      {
        user_id: STUDENT,
        plan_id: "cohort",
        source: "purchase",
        source_ref: "cs_seat",
        revoked_at: "2026-11-20T00:00:00Z",
      },
    ];
    expect(await holdsCohort(STUDENT, NOW)).toBe(true);
  });

  it("MEDIUM 1: still paused when the student had some other refund (a Pro month)", async () => {
    // other refunds are never read: only this grant's own checkout decides
    m.grants = [
      {
        user_id: STUDENT,
        plan_id: "cohort",
        source: "purchase",
        source_ref: "cs_seat",
        revoked_at: "2026-11-20T00:00:00Z",
      },
    ];
    m.refundedOn = { cs_seat: 0, cs_pro_month: 6900 };
    expect(await holdsCohort(STUDENT, NOW)).toBe(true);
  });

  it("a paid or placed seat for a cohort not started yet", async () => {
    for (const status of ["paid", "placed"]) {
      m.seats = [{ clerk_user_id: STUDENT, status, program_id: "cohort-march-2027" }];
      expect(await holdsCohort(STUDENT, NOW)).toBe(true);
    }
  });

  it("HIGH 1: a place in a running Cohort class, with no grant or seat yet (hand placement, bank clearing)", async () => {
    m.members = [{ user_id: "uuid-1", left_at: null, cohort: cohort() }];
    expect(await holdsCohort(STUDENT, NOW)).toBe(true);
  });

  it("a class counts through its SAT day in Central, not in UTC", async () => {
    m.users = [{ id: "uuid-1", clerk_id: STUDENT, sat_test_date: null }];
    m.members = [{ user_id: "uuid-1", left_at: null, cohort: cohort({ sat_date: "2027-03-06" }) }];
    // the day before, noon CST
    expect(await holdsCohort(STUDENT, new Date("2027-03-05T18:00:00Z"))).toBe(true);
    // the SAT day, 23:30 CST (already March 7 in UTC)
    expect(await holdsCohort(STUDENT, new Date("2027-03-07T05:30:00Z"))).toBe(true);
    // the day after, 00:30 CST
    expect(await holdsCohort(STUDENT, new Date("2027-03-07T06:30:00Z"))).toBe(false);
  });

  it("a seat counts through its program's last day in Central, not in UTC", async () => {
    // the March program runs 2027-01-04 plus nine weeks: its last day is March 8
    m.users = [{ id: "uuid-1", clerk_id: STUDENT, sat_test_date: null }];
    m.seats = [{ clerk_user_id: STUDENT, status: "paid", program_id: "cohort-march-2027" }];
    // March 8, 23:30 CST (already March 9 in UTC)
    expect(await holdsCohort(STUDENT, new Date("2027-03-09T05:30:00Z"))).toBe(true);
    // March 9, 00:30 CST
    expect(await holdsCohort(STUDENT, new Date("2027-03-09T06:30:00Z"))).toBe(false);
  });

  it("an unclaimed seat ends on the same Central day", async () => {
    m.users = [{ id: "uuid-1", clerk_id: STUDENT, sat_test_date: null, email: "ava@example.test" }];
    m.seats = [
      {
        clerk_user_id: null,
        status: "paid",
        program_id: "cohort-march-2027",
        "details->>buyer": STUDENT,
      },
    ];
    expect(await holdsCohort(STUDENT, new Date("2027-03-09T05:30:00Z"))).toBe(true);
    expect(await holdsCohort(STUDENT, new Date("2027-03-09T06:30:00Z"))).toBe(false);
  });

  it("HIGH 1: a paid seat no account has claimed yet, made by the student or under their email", async () => {
    m.seats = [
      {
        clerk_user_id: null,
        status: "paid",
        program_id: "cohort-march-2027",
        "details->>buyer": STUDENT,
      },
    ];
    expect(await holdsCohort(STUDENT, NOW)).toBe(true);
    m.seats = [
      {
        clerk_user_id: null,
        status: "paid",
        program_id: "cohort-march-2027",
        parent_email: "AVA@example.test",
      },
    ];
    expect(await holdsCohort(STUDENT, NOW)).toBe(true);
    // someone else's unclaimed seat, or one for a cohort that has ended, does not count
    m.seats = [
      {
        clerk_user_id: null,
        status: "paid",
        program_id: "cohort-march-2027",
        parent_email: "x@example.test",
      },
    ];
    expect(await holdsCohort(STUDENT, NOW)).toBe(false);
    m.seats = [
      {
        clerk_user_id: null,
        status: "paid",
        program_id: "cohort-march-2027",
        "details->>buyer": STUDENT,
      },
    ];
    expect(await holdsCohort(STUDENT, new Date("2027-04-01T12:00:00Z"))).toBe(false);
  });

  it("a connected parent's paid seat counts for the child it names, before the child has opened it", async () => {
    m.links = [{ student_user_id: "uuid-1", parent: { clerk_id: "user_parent" } }];
    const seat = (over: Record<string, unknown> = {}) => ({
      id: "seat-1",
      clerk_user_id: null,
      status: "paid",
      program_id: "cohort-march-2027",
      parent_email: "mum@example.test",
      "details->>buyer": "user_parent",
      student_first_name: " ava",
      ...over,
    });
    m.seats = [seat()];
    expect(await holdsCohort(STUDENT, NOW)).toBe(true);
    expect(await boughtCohort(STUDENT, NOW)).toBe(true);
    // the seat being claimed is not a second one
    expect(await boughtCohort(STUDENT, NOW, "seat-1")).toBe(false);
    // paid by bank, the money on its way
    m.seats = [seat({ ...started(), "details->>buyer": "user_parent" })];
    m.sessions = { cs_bank: bankSession("processing") };
    expect(await holdsCohort(STUDENT, NOW)).toBe(true);
    // a sister's seat, a stranger's, or one not paid for
    m.seats = [seat({ student_first_name: "Mia" })];
    expect(await holdsCohort(STUDENT, NOW)).toBe(false);
    m.seats = [seat({ "details->>buyer": "user_other" })];
    expect(await holdsCohort(STUDENT, NOW)).toBe(false);
    m.seats = [seat({ status: "started" })];
    expect(await holdsCohort(STUDENT, NOW)).toBe(false);
  });

  it("365 MEDIUM 1: a started seat whose checkout is finished and paid by bank, money on the way", async () => {
    m.seats = [started()];
    m.sessions = { cs_bank: bankSession("processing") };
    expect(await holdsCohort(STUDENT, NOW)).toBe(true);
    // made under the student's email by a parent counts the same
    m.seats = [started({ "details->>buyer": "user_parent", parent_email: "ava@example.test" })];
    expect(await holdsCohort(STUDENT, NOW)).toBe(true);
  });

  it("365 L1: a started seat whose checkout is already paid (the row not caught up yet)", async () => {
    m.seats = [started()];
    m.sessions = { cs_bank: bankSession("succeeded", { payment_status: "paid" }) };
    expect(await holdsCohort(STUDENT, NOW)).toBe(true);
  });

  it("365 L4: too many unfinished seat payments refuses, and tells the founder once a day", async () => {
    m.seats = Array.from({ length: 6 }, (_, i) =>
      started({ id: `seat-${i}`, stripe_checkout_session_id: `cs_${i}` })
    );
    alert.mockClear();
    await expect(holdsCohort(STUDENT, NOW)).rejects.toThrow("too many");
    expect(alert).toHaveBeenCalledWith(
      `cohort-check-blocked:${STUDENT}:2026-12-02`,
      "cohort-check-blocked",
      expect.anything()
    );
  });

  it("365 LOW: a seat the student made counts even before their account row exists", async () => {
    m.users = [];
    m.seats = [
      {
        clerk_user_id: null,
        status: "paid",
        program_id: "cohort-march-2027",
        "details->>buyer": STUDENT,
      },
    ];
    expect(await holdsCohort(STUDENT, NOW)).toBe(true);
    m.seats = [started()];
    m.sessions = { cs_bank: bankSession("processing") };
    expect(await holdsCohort(STUDENT, NOW)).toBe(true);
  });

  it("a partial refund keeps the seat: still paused", async () => {
    m.grants = [
      {
        user_id: STUDENT,
        plan_id: "cohort",
        source: "purchase",
        source_ref: "cs_seat",
        revoked_at: "2026-11-20T00:00:00Z",
      },
    ];
    m.refundedOn = { cs_seat: 10000 };
    expect(await holdsCohort(STUDENT, NOW)).toBe(true);
  });
});

describe("may buy: not on the Cohort now", () => {
  it("someone with no sign of the Cohort", async () => {
    expect(await holdsCohort(STUDENT, NOW)).toBe(false);
  });

  it("a refunded seat: its reservation cancelled (a seat paid before the account: no user on the refund)", async () => {
    m.grants = [
      {
        user_id: STUDENT,
        plan_id: "cohort",
        source: "purchase",
        source_ref: "cs_seat",
        revoked_at: "2026-11-20T00:00:00Z",
      },
    ];
    m.seats = [
      {
        clerk_user_id: STUDENT,
        status: "cancelled",
        program_id: "cohort-march-2027",
        stripe_checkout_session_id: "cs_seat",
      },
    ];
    expect(await holdsCohort(STUDENT, NOW)).toBe(false);
  });

  it("a refunded purchase: money given back on its own checkout's charge", async () => {
    m.grants = [
      {
        user_id: STUDENT,
        plan_id: "cohort",
        source: "purchase",
        source_ref: "cs_seat",
        revoked_at: "2026-11-20T00:00:00Z",
      },
    ];
    m.refundedOn = { cs_seat: 99500 };
    expect(await holdsCohort(STUDENT, NOW)).toBe(false);
  });

  it("MEDIUM 1: a comp an admin ended is not a pause", async () => {
    m.grants = [
      {
        user_id: STUDENT,
        plan_id: "cohort",
        source: "admin",
        source_ref: null,
        revoked_at: "2026-11-20T00:00:00Z",
      },
    ];
    expect(await holdsCohort(STUDENT, NOW)).toBe(false);
    // and with no SAT date set, still not barred
    m.users = [{ id: "uuid-1", clerk_id: STUDENT, sat_test_date: null }];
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

  it("a class of the retired seminar tier (the old automatic placement) is not the Cohort", async () => {
    m.members = [{ user_id: "uuid-1", left_at: null, cohort: cohort({ tier: "group" }) }];
    expect(await holdsCohort(STUDENT, NOW)).toBe(false);
  });

  it("365 MEDIUM 1: a started seat not yet paid, whose bank payment failed, or another seat's checkout", async () => {
    m.seats = [started()];
    m.sessions = { cs_bank: bankSession("requires_payment_method", { status: "open" }) };
    expect(await holdsCohort(STUDENT, NOW)).toBe(false); // the payment page is still open
    m.sessions = { cs_bank: bankSession("requires_payment_method") };
    expect(await holdsCohort(STUDENT, NOW)).toBe(false); // the bank payment failed
    m.sessions = { cs_bank: bankSession("processing", { metadata: { reservationId: "seat-2" } }) };
    expect(await holdsCohort(STUDENT, NOW)).toBe(false); // not this seat's checkout
    m.seats = [started({ updated_at: "2026-10-01T00:00:00Z" })];
    m.sessions = { cs_bank: bankSession("processing") };
    expect(await holdsCohort(STUDENT, NOW)).toBe(false); // older than any bank payment takes
  });

  it("365 LOW: no account row and a paused Cohort grant fails closed", async () => {
    m.users = [];
    m.grants = [
      {
        user_id: STUDENT,
        plan_id: "cohort",
        source: "purchase",
        source_ref: "cs_seat",
        revoked_at: "2026-11-20T00:00:00Z",
      },
    ];
    await expect(holdsCohort(STUDENT, NOW)).rejects.toThrow();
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
        source: "purchase",
        source_ref: "cs_seat",
        revoked_at: "2026-10-20T00:00:00Z",
      },
    ];
    expect(await holdsCohort(STUDENT, NOW)).toBe(false);
  });

  it("a paused grant follows the Cohort's own SAT, not a later saved date (founder, 2026-12-09)", async () => {
    // saved June, but the cohort ended with the November SAT
    m.users = [{ id: "uuid-1", clerk_id: STUDENT, sat_test_date: "2027-06-05" }];
    m.cohortSat = "2026-11-07";
    m.grants = [
      {
        user_id: STUDENT,
        plan_id: "cohort",
        source: "purchase",
        source_ref: "cs_seat",
        revoked_at: "2026-10-20T00:00:00Z",
      },
    ];
    expect(await holdsCohort(STUDENT, NOW)).toBe(false);
  });
});

describe("a paused Cohort with its own SAT ahead", () => {
  it("still counts when the saved date has passed", async () => {
    m.users = [{ id: "uuid-1", clerk_id: STUDENT, sat_test_date: "2026-11-07" }];
    m.cohortSat = "2027-03-06";
    m.grants = [
      {
        user_id: STUDENT,
        plan_id: "cohort",
        source: "purchase",
        source_ref: "cs_seat",
        revoked_at: "2026-10-20T00:00:00Z",
      },
    ];
    expect(await holdsCohort(STUDENT, NOW)).toBe(true);
  });
});

describe("a paused Cohort bought again after an old class's SAT (review of the admin's To place change)", () => {
  it("is dated by the saved date, not by last fall's class", async () => {
    // last fall's class (left_at never set) is the only cohort SAT known; the new purchase came after it
    m.users = [{ id: "uuid-1", clerk_id: STUDENT, sat_test_date: "2027-06-05" }];
    m.cohortSat = "2026-11-07";
    m.grants = [
      {
        user_id: STUDENT,
        plan_id: "cohort",
        source: "purchase",
        source_ref: "cs_seat",
        starts_at: "2026-11-09T15:00:00Z",
        revoked_at: "2026-11-20T00:00:00Z",
      },
    ];
    expect(await holdsCohort(STUDENT, NOW)).toBe(true);
  });
});
