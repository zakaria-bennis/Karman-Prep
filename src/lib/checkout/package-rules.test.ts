import { beforeEach, describe, expect, it, vi } from "vitest";

/** A small stand-in for the tables package-rules reads and writes. */
const m = vi.hoisted(() => ({
  subs: [] as {
    user_id: string;
    stripe_subscription_id: string;
    plan_id: string;
    status: string;
  }[],
  grants: [] as {
    user_id: string;
    plan_id: string;
    source?: string;
    source_ref?: string;
    revoked_at: string | null;
  }[],
  members: [] as { user_id: string; left_at: string | null }[],
  seats: [] as { clerk_user_id: string; status: string }[],
  users: [] as { id: string; clerk_id: string; sat_test_date: string | null; first_name: string }[],
  events: [] as { source: string; external_event_id: string }[],
  updates: [] as { id: string; status: string }[],
  /** Stripe's side: each subscription's status and when it started (seconds) */
  stripeSubs: {} as Record<string, { status: string; created: number } | undefined>,
  charge: { refunded: false, amount_refunded: 0, disputed: false } as {
    refunded: boolean;
    amount_refunded: number;
    disputed: boolean;
    created?: number;
  },
  /** Stripe's list of a customer's subscriptions (a plan whose record has not arrived) */
  listed: [] as { id: string; status: string; created: number; metadata: Record<string, string> }[],
  list: vi.fn(),
  sessionRetrieve: vi.fn(),
  planIds: [] as string[],
  planFails: false,
  hours: [] as { user_id: string; hours: number }[],
  retrieve: vi.fn(),
  cancel: vi.fn(),
  piUpdate: vi.fn(async () => ({})),
  alert: vi.fn(async () => {}),
  /** The purchase grant recordPackage writes (or finds): its paid moment and whether withdrawn. */
  stored: null as null | { startsAt: string; revokedAt: string | null },
  recordGrant: vi.fn(),
  revokeGrant: vi.fn(async () => 1),
}));

vi.mock("server-only", () => ({}));
vi.mock("@/lib/integrations/stripe/client", () => ({
  stripe: {
    subscriptions: { retrieve: m.retrieve, cancel: m.cancel, list: m.list },
    checkout: { sessions: { retrieve: m.sessionRetrieve } },
    paymentIntents: {
      retrieve: async () => ({ latest_charge: { id: "ch_1", ...m.charge } }),
      update: m.piUpdate,
    },
  },
}));
vi.mock("@/lib/billing/alerts", () => ({ alertUntilSent: m.alert }));
vi.mock("@/lib/plans", () => ({
  recordPurchaseGrant: m.recordGrant,
  revokeGrant: m.revokeGrant,
  getPlan: async () => {
    if (m.planFails) throw new Error("Synthetic plan read failure");
    return { planIds: m.planIds };
  },
}));

/** Rows of a table, filtered by the eq/in/is calls made on it. */
function table(name: string) {
  const source = (): Record<string, unknown>[] =>
    ({
      subscriptions: m.subs,
      plan_grants: m.grants,
      cohort_members: m.members,
      seat_reservations: m.seats,
      users: m.users,
      webhook_events: m.events,
      private_hour_purchases: m.hours,
    })[name] as Record<string, unknown>[];
  const where: ((r: Record<string, unknown>) => boolean)[] = [];
  let update: Record<string, unknown> | null = null;
  const rows = () => source().filter((r) => where.every((w) => w(r)));
  const q = {
    select: () => q,
    eq: (col: string, v: unknown) => {
      where.push((r) => r[col] === v);
      return q;
    },
    in: (col: string, vs: unknown[]) => {
      where.push((r) => vs.includes(r[col]));
      return q;
    },
    is: (col: string, v: unknown) => {
      where.push((r) => (r[col] ?? null) === v);
      return q;
    },
    limit: () => q,
    order: () => q,
    maybeSingle: async () => ({ data: rows()[0] ?? null, error: null }),
    update: (row: Record<string, unknown>) => {
      update = row;
      return q;
    },
    insert: async (row: Record<string, unknown>) => {
      if (name === "webhook_events") m.events.push(row as never);
      return { error: null };
    },
    then: (done: (v: unknown) => unknown) => {
      if (update) {
        for (const r of rows())
          m.updates.push({ id: String(r.stripe_subscription_id), status: String(update.status) });
        return done({ error: null });
      }
      return done({ data: rows(), error: null });
    },
  };
  return q;
}
vi.mock("@/lib/supabase/server", () => ({ createAdminClient: () => ({ from: table }) }));

vi.mock("./cohort-now", () => ({ holdsCohort: vi.fn(), holdsCohortCached: vi.fn() }));

import {
  alertCohortOverPrivate,
  endClaimedPlan,
  endReplacedPlans,
  endedLine,
  packageSaleEndsFor,
  paidInTime,
  recordPackage,
} from "./package-rules";

const STUDENT = "user_1";
/** The paid package: checkout made at second 1000. */
const PAID = { id: "cs_paid", created: 1000, planId: "private-10", paymentIntent: "pi_1" };
const pro = (id = "sub_pro", status = "active") => ({
  user_id: STUDENT,
  stripe_subscription_id: id,
  plan_id: "pro",
  status,
});

beforeEach(() => {
  vi.clearAllMocks();
  m.subs = [pro()];
  m.grants = [
    {
      user_id: STUDENT,
      plan_id: "private-10",
      source: "purchase",
      source_ref: "cs_paid",
      revoked_at: null,
    },
  ];
  m.members = [];
  m.seats = [];
  m.users = [{ id: "uuid-1", clerk_id: STUDENT, sat_test_date: null, first_name: "Ava" }];
  m.hours = [];
  m.planFails = false;
  m.events = [];
  m.updates = [];
  m.stripeSubs = { sub_pro: { status: "active", created: 500 } };
  m.charge = { refunded: false, amount_refunded: 0, disputed: false };
  m.planIds = ["private-10", "pro"];
  m.listed = [];
  m.list.mockImplementation(() => ({ autoPagingToArray: async () => m.listed }));
  m.sessionRetrieve.mockImplementation(async (id: string) => ({
    id,
    created: 1000,
    payment_intent: "pi_1",
  }));
  m.retrieve.mockImplementation(async (id: string) => {
    const s = m.stripeSubs[id];
    if (!s)
      throw Object.assign(new Error(`No such subscription: '${id}'`), { code: "resource_missing" });
    return { id, ...s };
  });
  m.cancel.mockImplementation(async (id: string) => {
    m.stripeSubs[id] = { ...m.stripeSubs[id]!, status: "canceled" };
    return { id, status: "canceled" };
  });
});

describe("a paid package ends the renewing plan", () => {
  it("cancels a Pro plan that started before the purchase, at once, with Stripe's default (no refund)", async () => {
    expect(await endReplacedPlans(STUDENT, PAID)).toEqual(["Pro"]);
    const [id, params] = m.cancel.mock.calls[0];
    expect(id).toBe("sub_pro");
    expect(params).not.toHaveProperty("prorate");
    expect(params).not.toHaveProperty("invoice_now");
    expect(m.updates).toEqual([{ id: "sub_pro", status: "canceled" }]);
    // the receipt page says so, now that it is true
    expect(m.piUpdate).toHaveBeenCalledWith("pi_1", {
      description: expect.stringContaining("Pro plan has ended"),
    });
  });

  it("HIGH 1: an old paid checkout reopened later never cancels a Pro plan bought after it", async () => {
    // December: Private, Pro cancelled
    expect(await endReplacedPlans(STUDENT, PAID)).toEqual(["Pro"]);
    // April: a new Pro; the old /checkout/pay link is reopened, or the webhook is resent
    m.subs = [pro("sub_new")];
    m.stripeSubs.sub_new = { status: "active", created: 5000 };
    m.cancel.mockClear();
    expect(await endReplacedPlans(STUDENT, PAID)).toEqual([]);
    expect(m.cancel).not.toHaveBeenCalled();
  });

  it("HIGH 1: even before it ever ran, a plan that started after the payment is left alone", async () => {
    m.stripeSubs.sub_pro = { status: "active", created: 2000 };
    expect(await endReplacedPlans(STUDENT, PAID)).toEqual([]);
    expect(m.cancel).not.toHaveBeenCalled();
    expect(m.alert).toHaveBeenCalledWith(
      "package-plan-left:cs_paid",
      "package-plan-left",
      expect.anything()
    );
  });

  it("HIGH 1: does nothing when the package's grant is revoked, or its payment refunded or disputed", async () => {
    m.grants[0].revoked_at = "2026-12-03T00:00:00Z";
    expect(await endReplacedPlans(STUDENT, PAID)).toEqual([]);
    m.grants[0].revoked_at = null;
    for (const charge of [
      { refunded: true, amount_refunded: 149500, disputed: false },
      { refunded: false, amount_refunded: 100, disputed: false },
      { refunded: false, amount_refunded: 0, disputed: true },
    ]) {
      m.charge = charge;
      expect(await endReplacedPlans(STUDENT, PAID)).toEqual([]);
    }
    expect(m.cancel).not.toHaveBeenCalled();
  });

  it("HIGH 2: keeps Pro when the package gives no access (the SAT date has passed), and tells the founder", async () => {
    m.planIds = ["pro"]; // the grant is written but does not count
    expect(await endReplacedPlans(STUDENT, PAID)).toEqual([]);
    expect(m.cancel).not.toHaveBeenCalled();
    expect(m.alert).toHaveBeenCalledWith(
      "package-no-access:cs_paid",
      "package-no-access",
      expect.objectContaining({ subject: expect.stringContaining("Pro kept") })
    );
  });

  it("MEDIUM 5: a subscription Stripe does not know is marked ended, with no retry loop", async () => {
    m.subs = [pro("sub_unknown")];
    expect(await endReplacedPlans(STUDENT, PAID)).toEqual([]);
    expect(m.cancel).not.toHaveBeenCalled();
    expect(m.updates).toEqual([{ id: "sub_unknown", status: "canceled" }]);
    expect(m.alert).not.toHaveBeenCalled();
  });

  it("counts a cancel the payment page and the webhook raced for as done, with no alert", async () => {
    m.cancel.mockImplementation(async (id: string) => {
      m.stripeSubs[id] = { ...m.stripeSubs[id]!, status: "canceled" };
      throw new Error("Synthetic: already cancelled");
    });
    expect(await endReplacedPlans(STUDENT, PAID)).toEqual(["Pro"]);
    expect(m.alert).not.toHaveBeenCalled();
  });

  it("cancels a past due, unpaid or not-yet-paid plan too", async () => {
    for (const status of ["past_due", "unpaid", "incomplete"]) {
      m.events = [];
      m.subs = [pro("sub_x", status)];
      m.stripeSubs.sub_x = { status, created: 500 };
      expect(await endReplacedPlans(STUDENT, PAID)).toEqual(["Pro"]);
    }
  });

  it("throws and alerts when Stripe refuses, recording nothing", async () => {
    m.cancel.mockRejectedValue(new Error("Synthetic Stripe failure"));
    await expect(endReplacedPlans(STUDENT, PAID)).rejects.toThrow("Synthetic Stripe failure");
    expect(m.alert).toHaveBeenCalledWith(
      "plan-cancel:sub_pro",
      "plan-cancel-failed",
      expect.anything()
    );
    expect(m.updates).toEqual([]);
    expect(m.events).toEqual([]);
  });

  it("leaves a tutor plan alone", async () => {
    m.subs = [
      {
        user_id: STUDENT,
        stripe_subscription_id: "sub_t",
        plan_id: "tutor-affiliate",
        status: "active",
      },
    ];
    expect(await endReplacedPlans(STUDENT, PAID)).toEqual([]);
    expect(m.cancel).not.toHaveBeenCalled();
  });

  it("words the line for whoever paid", () => {
    expect(endedLine(["Pro"])).toBe(
      "Your Pro plan has ended, so you won't be billed for it again. Private includes everything in it."
    );
    expect(endedLine(["Pro"], "Ava")).toMatch(/^Ava's Pro plan has ended/);
    expect(endedLine([])).toBeNull();
  });
});

describe("MEDIUM C: a plan is judged against when the package was paid", () => {
  it("cancels a Pro started after the checkout opened but before it was paid", async () => {
    m.stripeSubs.sub_pro = { status: "active", created: 2000 }; // checkout 1000, Pro 2000
    m.charge = { ...m.charge, created: 3000 }; // paid 3000
    expect(await endReplacedPlans(STUDENT, PAID)).toEqual(["Pro"]);
    expect(m.cancel).toHaveBeenCalledWith("sub_pro", expect.anything());
  });

  it("leaves a Pro started after the payment running, tells the founder, and still records the run", async () => {
    m.stripeSubs.sub_pro = { status: "active", created: 4000 };
    m.charge = { ...m.charge, created: 3000 };
    expect(await endReplacedPlans(STUDENT, PAID)).toEqual([]);
    expect(m.cancel).not.toHaveBeenCalled();
    expect(m.alert).toHaveBeenCalledWith(
      "package-plan-left:cs_paid",
      "package-plan-left",
      expect.objectContaining({
        lines: expect.arrayContaining([expect.stringContaining("sub_pro")]),
      })
    );
    expect(m.events).toEqual([expect.objectContaining({ external_event_id: "cs_paid" })]);
  });

  it("LOW 4: reads every page of a customer's plans, not the first 20", async () => {
    m.subs = [];
    m.stripeSubs = { sub_late: { status: "active", created: 500 } };
    m.listed = [
      ...Array.from({ length: 30 }, (_, i) => ({
        id: `sub_old_${i}`,
        status: "canceled",
        created: 100,
        metadata: { userId: STUDENT, planId: "pro" },
      })),
      {
        id: "sub_late",
        status: "active",
        created: 500,
        metadata: { userId: STUDENT, planId: "pro" },
      },
    ];
    expect(await endReplacedPlans(STUDENT, { ...PAID, customer: "cus_1" })).toEqual(["Pro"]);
    expect(m.cancel).toHaveBeenCalledWith("sub_late", expect.anything());
  });

  it("finds and cancels a Pro that Stripe has but our records do not yet", async () => {
    m.subs = [];
    m.stripeSubs = { sub_stripe_only: { status: "active", created: 500 } };
    m.listed = [
      {
        id: "sub_stripe_only",
        status: "active",
        created: 500,
        metadata: { userId: STUDENT, planId: "pro" },
      },
      // another student's plan on the same parent's customer is not touched
      {
        id: "sub_other",
        status: "active",
        created: 500,
        metadata: { userId: "user_2", planId: "pro" },
      },
    ];
    expect(await endReplacedPlans(STUDENT, { ...PAID, customer: "cus_1" })).toEqual(["Pro"]);
    expect(m.list).toHaveBeenCalledWith(expect.objectContaining({ customer: "cus_1" }));
    expect(m.cancel).toHaveBeenCalledTimes(1);
    expect(m.cancel).toHaveBeenCalledWith("sub_stripe_only", expect.anything());
  });

  it("is done quietly only when there is truly no plan, in our records or in Stripe", async () => {
    m.subs = [];
    expect(await endReplacedPlans(STUDENT, { ...PAID, customer: "cus_1" })).toEqual([]);
    expect(m.alert).not.toHaveBeenCalled();
    expect(m.events).toEqual([expect.objectContaining({ external_event_id: "cs_paid" })]);
  });
});

describe("LOW G: the receipt line names the student when a parent paid", () => {
  it("says the student's name to a parent, and Your to the student", async () => {
    expect(await endReplacedPlans(STUDENT, { ...PAID, buyerId: "user_parent" })).toEqual(["Pro"]);
    expect(m.piUpdate).toHaveBeenCalledWith("pi_1", {
      description: expect.stringMatching(/^Ava's Pro plan has ended/),
    });
  });
  it("says Your when the student paid", async () => {
    await endReplacedPlans(STUDENT, { ...PAID, buyerId: STUDENT });
    expect(m.piUpdate).toHaveBeenCalledWith("pi_1", {
      description: expect.stringMatching(/^Your Pro plan has ended/),
    });
  });
});

describe("HIGH 2: a package is sold only until the SAT day starts, in Central", () => {
  it("has no end with no SAT date, and ends at midnight Central as the SAT day starts", async () => {
    expect(await packageSaleEndsFor(STUDENT)).toBeNull();
    m.users[0].sat_test_date = "2027-03-06";
    expect((await packageSaleEndsFor(STUDENT))?.toISOString()).toBe("2027-03-06T06:00:00.000Z");
  });

  it("counts a payment in time through 23:30 Central the day before, not from 00:30 on the day", async () => {
    m.users[0].sat_test_date = "2027-03-06";
    const ends = await packageSaleEndsFor(STUDENT);
    expect(paidInTime(ends, new Date("2027-03-05T18:00:00Z"))).toBe(true); // the day before, noon
    expect(paidInTime(ends, new Date("2027-03-06T05:30:00Z"))).toBe(true); // Mar 5, 23:30 CST
    expect(paidInTime(ends, new Date("2027-03-06T06:30:00Z"))).toBe(false); // Mar 6, 00:30 CST
    expect(paidInTime(null, new Date("2030-01-01T00:00:00Z"))).toBe(true); // no SAT date
  });
});

describe("a guest Pro claimed by a student who already holds Private", () => {
  const CLAIMED = { stripe_subscription_id: "sub_guest", plan_id: "pro" };
  it("cancels it when it started before the Private payment", async () => {
    m.stripeSubs = { sub_guest: { status: "active", created: 500 } };
    expect(await endClaimedPlan(STUDENT, CLAIMED)).toEqual(["Pro"]);
    expect(m.cancel).toHaveBeenCalledWith("sub_guest", expect.anything());
  });
  it("leaves it running and tells the founder when it started after", async () => {
    m.stripeSubs = { sub_guest: { status: "active", created: 5000 } };
    expect(await endClaimedPlan(STUDENT, CLAIMED)).toEqual([]);
    expect(m.cancel).not.toHaveBeenCalled();
    expect(m.alert).toHaveBeenCalledWith(
      "package-plan-left:cs_paid:sub_guest",
      "package-plan-left",
      expect.anything()
    );
  });
  it("does nothing without a standing package that counts, or once it was refunded", async () => {
    m.stripeSubs = { sub_guest: { status: "active", created: 500 } };
    m.planIds = ["pro"];
    expect(await endClaimedPlan(STUDENT, CLAIMED)).toEqual([]);
    m.planIds = ["private-10", "pro"];
    m.charge = { refunded: true, amount_refunded: 149500, disputed: false };
    expect(await endClaimedPlan(STUDENT, CLAIMED)).toEqual([]);
    m.charge = { refunded: false, amount_refunded: 0, disputed: false };
    m.grants = [];
    expect(await endClaimedPlan(STUDENT, CLAIMED)).toEqual([]);
    expect(m.cancel).not.toHaveBeenCalled();
  });
});

describe("HIGH 1: the Cohort paid on top of Private hours", () => {
  it("tells the founder once per payment, and cancels nothing", async () => {
    m.planIds = ["cohort", "private-10"];
    await alertCohortOverPrivate(STUDENT, "cs_cohort");
    expect(m.alert).toHaveBeenCalledWith(
      "cohort-over-private:cs_cohort",
      "cohort-over-private",
      expect.objectContaining({
        lines: expect.arrayContaining([expect.stringContaining("Private 10")]),
      })
    );
    expect(m.cancel).not.toHaveBeenCalled();
  });
  it("365 MEDIUM 2b: counts hours bought on the Schedule tab", async () => {
    m.planIds = ["cohort"];
    m.users = [{ id: "uuid-1", clerk_id: STUDENT, sat_test_date: null, first_name: "Ava" }];
    m.hours = [
      { user_id: "uuid-1", hours: 3 },
      { user_id: "uuid-1", hours: 2 },
      { user_id: "uuid-9", hours: 4 },
    ];
    await alertCohortOverPrivate(STUDENT, "cs_cohort");
    expect(m.alert).toHaveBeenCalledWith(
      "cohort-over-private:cs_cohort",
      "cohort-over-private",
      expect.objectContaining({
        lines: expect.arrayContaining([
          expect.stringContaining("5 hours bought on the Schedule tab"),
        ]),
      })
    );
    m.hours = [];
  });
  it("365 MEDIUM 2a: when the hours cannot be checked, the founder is told to check by hand", async () => {
    m.planFails = true;
    await expect(alertCohortOverPrivate(STUDENT, "cs_cohort")).rejects.toThrow("Synthetic");
    expect(m.alert).toHaveBeenCalledWith(
      "cohort-over-private-check:cs_cohort",
      "cohort-over-private",
      expect.anything()
    );
    m.planFails = false;
  });
  it("says nothing when the student holds no Private hours", async () => {
    m.planIds = ["cohort", "pro"];
    await alertCohortOverPrivate(STUDENT, "cs_cohort");
    expect(m.alert).not.toHaveBeenCalled();
  });
});

describe("D4: a package paid after its sale ended is kept, withdrawn, and the founder told", () => {
  // the March 6, 2027 SAT: the sale ends at 06:00 UTC, midnight Central as the day starts
  const paid = (iso: string) => ({
    userId: STUDENT,
    planId: "private-10" as const,
    checkoutSessionId: "cs_late",
    paidAt: new Date(iso),
    paymentRef: "pi_late",
  });
  beforeEach(() => {
    m.users[0].sat_test_date = "2027-03-06";
    m.stored = null;
    m.recordGrant.mockImplementation(async (g: { purchasedAt: Date }) => {
      m.stored ??= { startsAt: g.purchasedAt.toISOString(), revokedAt: null };
      return { grant: m.stored, status: "created" };
    });
  });

  it("counts a payment at 23:30 Central the day before: no alert, nothing withdrawn", async () => {
    expect(await recordPackage(paid("2027-03-06T05:30:00Z"))).toBe("counted");
    expect(m.revokeGrant).not.toHaveBeenCalled();
    expect(m.alert).not.toHaveBeenCalled();
  });

  it("without Practice or Pro: kept, withdrawn, one alert, nothing refunded or cancelled", async () => {
    m.subs = [];
    expect(await recordPackage(paid("2027-03-06T06:30:00Z"))).toBe("late"); // 00:30 Central
    expect(m.recordGrant).toHaveBeenCalledWith(
      expect.objectContaining({ checkoutSessionId: "cs_late", planId: "private-10" })
    );
    expect(m.revokeGrant).toHaveBeenCalledWith({
      source: "purchase",
      sourceRef: "cs_late",
      userId: STUDENT,
    });
    expect(m.alert).toHaveBeenCalledTimes(1);
    expect(m.alert).toHaveBeenCalledWith(
      "late-sale:pi_late",
      "late-sale",
      expect.objectContaining({ subject: expect.stringContaining("refund") })
    );
    expect(m.piUpdate).not.toHaveBeenCalled();
    expect(m.updates).toEqual([]);
  });

  it("with Pro: the same one alert, and the Pro plan is left running", async () => {
    expect(m.subs.length).toBe(1);
    expect(await recordPackage(paid("2027-03-07T15:00:00Z"))).toBe("late"); // the day after
    expect(m.alert).toHaveBeenCalledTimes(1);
    expect(m.alert).toHaveBeenCalledWith("late-sale:pi_late", "late-sale", expect.anything());
    expect(m.updates).toEqual([]);
    expect(m.piUpdate).not.toHaveBeenCalled();
  });

  it("is judged by the moment first recorded: a later retry never turns a counted one late", async () => {
    expect(await recordPackage(paid("2027-03-06T05:30:00Z"))).toBe("counted");
    // the webhook again, hours later: the grant already says when it was paid
    m.recordGrant.mockImplementation(async () => ({ grant: m.stored, status: "existing" }));
    expect(await recordPackage(paid("2027-03-06T12:00:00Z"))).toBe("counted");
    expect(m.revokeGrant).not.toHaveBeenCalled();
    expect(m.alert).not.toHaveBeenCalled();
  });

  it("a retry of a late one withdraws nothing twice", async () => {
    m.recordGrant.mockImplementation(async () => ({
      grant: { startsAt: "2027-03-06T06:30:00.000Z", revokedAt: "2027-03-06T06:30:01.000Z" },
      status: "existing",
    }));
    expect(await recordPackage(paid("2027-03-06T07:00:00Z"))).toBe("late");
    expect(m.revokeGrant).not.toHaveBeenCalled();
    expect(m.alert).toHaveBeenCalledTimes(1); // sent once in all: alertUntilSent is keyed
  });
});
