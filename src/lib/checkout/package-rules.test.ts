import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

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
      if (name === "webhook_events") {
        // unique per source and key, as in the database
        const e = row as { source: string; external_event_id: string };
        if (
          m.events.some((x) => x.source === e.source && x.external_event_id === e.external_event_id)
        )
          return { error: { code: "23505", message: "duplicate key" } };
        m.events.push(e);
      }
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
  endKeptPlans,
  endReplacedPlans,
  endedLine,
  packageSaleEndsFor,
  paidInTime,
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

  it("keeps Pro for a bank payment that lands on the SAT day itself, though the package still counts that day", async () => {
    // sent Mar 3, arrives Mar 6 08:00 UTC (02:00 Central) for the Mar 6 SAT: the package counts only
    // until noon UTC Mar 7, so cancelling Pro would leave the student on Free a day later
    vi.useFakeTimers({ toFake: ["Date"] });
    vi.setSystemTime(new Date("2027-03-06T08:00:00Z"));
    try {
      m.users[0].sat_test_date = "2027-03-06";
      m.charge = { ...m.charge, created: Date.parse("2027-03-03T15:00:00Z") / 1000 };
      expect(m.planIds).toContain("private-10"); // getPlan still counts it
      expect(await endReplacedPlans(STUDENT, PAID)).toEqual([]);
      expect(m.cancel).not.toHaveBeenCalled();
      expect(m.updates).toEqual([]);
      expect(m.alert).toHaveBeenCalledTimes(1);
      expect(m.alert).toHaveBeenCalledWith(
        "package-no-access:cs_paid",
        "package-no-access",
        expect.objectContaining({
          subject: expect.stringContaining("Pro kept"),
          lines: expect.arrayContaining([
            "Checkout cs_paid. Student user_1. Saved SAT date 2027-03-06.",
          ]),
        })
      );
      // the day before, the same payment ends Pro as usual
      vi.setSystemTime(new Date("2027-03-05T18:00:00Z"));
      m.alert.mockClear();
      expect(await endReplacedPlans(STUDENT, PAID)).toEqual(["Pro"]);
    } finally {
      vi.useRealTimers();
    }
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

describe("a later SAT date ends the Pro a late package kept (review of PR 477, 2026-12-08)", () => {
  const ended = () => m.events.filter((e) => e.source === "package-plan-end");
  /** The payment lands on the SAT day (Pro kept); then the student saves the next SAT. */
  async function keptThenNewDate() {
    vi.useFakeTimers({ toFake: ["Date"] });
    vi.setSystemTime(new Date("2027-03-06T08:00:00Z")); // 02:00 Central on the SAT day
    m.users[0].sat_test_date = "2027-03-06";
    expect(await endReplacedPlans(STUDENT, PAID)).toEqual([]);
    expect(m.cancel).not.toHaveBeenCalled();
    m.alert.mockClear();
    m.users[0].sat_test_date = "2027-05-01";
  }
  afterEach(() => vi.useRealTimers());

  it("ends it once; a second save, a webhook retry or a reopened receipt does nothing", async () => {
    await keptThenNewDate();
    expect(await endKeptPlans(STUDENT)).toEqual(["Pro"]);
    expect(m.cancel).toHaveBeenCalledTimes(1);
    expect(m.updates).toEqual([{ id: "sub_pro", status: "canceled" }]);
    expect(await endKeptPlans(STUDENT)).toEqual([]);
    expect(await endReplacedPlans(STUDENT, PAID)).toEqual([]);
    expect(m.cancel).toHaveBeenCalledTimes(1);
    expect(ended()).toHaveLength(1);
    expect(m.alert).not.toHaveBeenCalled();
  });

  it("asks Stripe nothing while the saved date has still passed (each portal load)", async () => {
    await keptThenNewDate();
    m.users[0].sat_test_date = "2027-03-06";
    m.sessionRetrieve.mockClear();
    expect(await endKeptPlans(STUDENT)).toEqual([]);
    expect(m.sessionRetrieve).not.toHaveBeenCalled();
    expect(m.cancel).not.toHaveBeenCalled();
  });

  it("does nothing for a package that kept nothing, or a student with no package", async () => {
    // a package paid in time: its own run (the webhook) ends the plan, not this
    expect(await endKeptPlans(STUDENT)).toEqual([]);
    m.grants = [];
    expect(await endKeptPlans(STUDENT)).toEqual([]);
    expect(m.sessionRetrieve).not.toHaveBeenCalled();
  });

  it("when Stripe will not cancel: the date's save goes on, the founder is told the truth, and the next load ends it", async () => {
    await keptThenNewDate();
    m.cancel.mockRejectedValueOnce(new Error("Synthetic Stripe outage"));
    expect(await endKeptPlans(STUDENT)).toEqual([]);
    expect(ended()).toHaveLength(0);
    expect(m.alert).toHaveBeenCalledTimes(1);
    const [key, kind, text] = m.alert.mock.calls[0] as unknown as [
      string,
      string,
      { lines: string[] },
    ];
    expect([key, kind]).toEqual([`plan-end-retry:${STUDENT}:cs_paid`, "plan-end-retry"]);
    const said = text.lines.join(" ");
    expect(said).toContain("tried again the next time the student opens their portal");
    expect(said).toContain("cancel it immediately, with no refund");
    expect(said).toContain("Synthetic Stripe outage");
    // never the webhook's words: no payment is sent again on this path
    expect(said).not.toContain("Stripe will send the payment again");
    // the student's next portal load
    expect(await endKeptPlans(STUDENT)).toEqual(["Pro"]);
    expect(ended()).toHaveLength(1);
  });

  it("when Stripe fails on a read: the founder is told, and the next load ends it", async () => {
    await keptThenNewDate();
    m.sessionRetrieve.mockRejectedValueOnce(
      Object.assign(new Error("Synthetic read failure"), { statusCode: 500 })
    );
    expect(await endKeptPlans(STUDENT)).toEqual([]);
    expect(m.alert).toHaveBeenCalledWith(
      `plan-end-retry:${STUDENT}:cs_paid`,
      "plan-end-retry",
      expect.objectContaining({
        lines: expect.arrayContaining([expect.stringContaining("Synthetic read failure")]),
      })
    );
    expect(m.cancel).not.toHaveBeenCalled();
    expect(await endKeptPlans(STUDENT)).toEqual(["Pro"]);
  });

  it("two saves at once end it once, and tell the founder nothing", async () => {
    await keptThenNewDate();
    // Stripe refuses to cancel what is already cancelled
    m.cancel.mockImplementation(async (id: string) => {
      if (m.stripeSubs[id]?.status === "canceled")
        throw new Error("This subscription is already canceled");
      m.stripeSubs[id] = { ...m.stripeSubs[id]!, status: "canceled" };
      return { id, status: "canceled" };
    });
    const both = await Promise.all([endKeptPlans(STUDENT), endKeptPlans(STUDENT)]);
    expect(both.flat()).toContain("Pro");
    expect(m.stripeSubs.sub_pro?.status).toBe("canceled");
    expect(ended()).toHaveLength(1);
    expect(m.alert).not.toHaveBeenCalled();
  });

  it("a Pro started after the late payment is left running, and the founder is told once", async () => {
    await keptThenNewDate();
    // the kept Pro was ended by hand; the student then started a new one after paying for Private
    m.subs = [pro("sub_new")];
    m.stripeSubs = { sub_new: { status: "active", created: 5000 } };
    expect(await endKeptPlans(STUDENT)).toEqual([]);
    expect(m.cancel).not.toHaveBeenCalled();
    expect(m.alert).toHaveBeenCalledWith(
      "package-plan-left:cs_paid",
      "package-plan-left",
      expect.anything()
    );
    // settled: the next loads ask nothing
    m.sessionRetrieve.mockClear();
    expect(await endKeptPlans(STUDENT)).toEqual([]);
    expect(m.sessionRetrieve).not.toHaveBeenCalled();
  });

  it("a late package refunded ends nothing, and is not asked of Stripe again", async () => {
    await keptThenNewDate();
    m.charge = { refunded: true, amount_refunded: 149500, disputed: false };
    expect(await endKeptPlans(STUDENT)).toEqual([]);
    expect(m.cancel).not.toHaveBeenCalled();
    expect(m.alert).not.toHaveBeenCalled();
    m.sessionRetrieve.mockClear();
    expect(await endKeptPlans(STUDENT)).toEqual([]);
    expect(m.sessionRetrieve).not.toHaveBeenCalled();
  });

  it("a checkout Stripe does not know is settled for good, not asked again on every load", async () => {
    await keptThenNewDate();
    m.sessionRetrieve.mockRejectedValueOnce(
      Object.assign(new Error("No such checkout.session: 'cs_paid'"), { code: "resource_missing" })
    );
    expect(await endKeptPlans(STUDENT)).toEqual([]);
    expect(m.cancel).not.toHaveBeenCalled();
    expect(m.alert).not.toHaveBeenCalled();
    m.sessionRetrieve.mockClear();
    expect(await endKeptPlans(STUDENT)).toEqual([]);
    expect(m.sessionRetrieve).not.toHaveBeenCalled();
  });

  it("paid in the last half hour before the SAT day: in time, so Pro ends at once and nothing is kept", async () => {
    vi.useFakeTimers({ toFake: ["Date"] });
    vi.setSystemTime(new Date("2027-03-06T05:45:00Z")); // 23:45 Central the evening before
    m.users[0].sat_test_date = "2027-03-06";
    expect(await endReplacedPlans(STUDENT, PAID)).toEqual(["Pro"]);
    expect(m.events.some((e) => e.source === "package-plan-kept")).toBe(false);
    // just after midnight the date has passed, and nothing is left to end
    vi.setSystemTime(new Date("2027-03-06T06:15:00Z"));
    m.cancel.mockClear();
    expect(await endKeptPlans(STUDENT)).toEqual([]);
    expect(m.cancel).not.toHaveBeenCalled();
  });

  it("one checkout that fails does not stop the student's other checkouts", async () => {
    await keptThenNewDate();
    // an older package, also kept, whose checkout Stripe cannot read just now
    m.grants.unshift({
      user_id: STUDENT,
      plan_id: "private-10",
      source: "purchase",
      source_ref: "cs_older",
      revoked_at: null,
    });
    m.events.push({ source: "package-plan-kept", external_event_id: "cs_older" });
    m.sessionRetrieve.mockImplementation(async (id: string) => {
      if (id === "cs_older") throw Object.assign(new Error("Synthetic"), { statusCode: 500 });
      return { id, created: 1000, payment_intent: "pi_1" };
    });
    expect(await endKeptPlans(STUDENT)).toEqual(["Pro"]);
    expect(m.alert).toHaveBeenCalledWith(
      `plan-end-retry:${STUDENT}:cs_older`,
      "plan-end-retry",
      expect.anything()
    );
  });
});
