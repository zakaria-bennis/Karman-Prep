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
  charge: { refunded: false, amount_refunded: 0, disputed: false },
  planIds: [] as string[],
  retrieve: vi.fn(),
  cancel: vi.fn(),
  piUpdate: vi.fn(async () => ({})),
  alert: vi.fn(async () => {}),
}));

vi.mock("server-only", () => ({}));
vi.mock("@/lib/integrations/stripe/client", () => ({
  stripe: {
    subscriptions: { retrieve: m.retrieve, cancel: m.cancel },
    paymentIntents: {
      retrieve: async () => ({ latest_charge: { id: "ch_1", ...m.charge } }),
      update: m.piUpdate,
    },
  },
}));
vi.mock("@/lib/billing/alerts", () => ({ alertUntilSent: m.alert }));
vi.mock("@/lib/plans", () => ({ getPlan: async () => ({ planIds: m.planIds }) }));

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

import { endReplacedPlans, endedLine, holdsCohort, packageWouldCount } from "./package-rules";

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
  m.events = [];
  m.updates = [];
  m.stripeSubs = { sub_pro: { status: "active", created: 500 } };
  m.charge = { refunded: false, amount_refunded: 0, disputed: false };
  m.planIds = ["private-10", "pro"];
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

  it("HIGH 1: even before it ever ran, a plan that started after the checkout is left alone", async () => {
    m.stripeSubs.sub_pro = { status: "active", created: 2000 };
    expect(await endReplacedPlans(STUDENT, PAID)).toEqual([]);
    expect(m.cancel).not.toHaveBeenCalled();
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

describe("MEDIUM 4: the Cohort check sees every sign of a seat", () => {
  it("is false for a student with no sign of one", async () => {
    m.grants = [];
    expect(await holdsCohort(STUDENT)).toBe(false);
  });
  it("is true for the plan in force", async () => {
    m.planIds = ["cohort"];
    expect(await holdsCohort(STUDENT)).toBe(true);
  });
  it("is true for a paused or revoked Cohort grant (a failed installment, a passed SAT date)", async () => {
    m.planIds = [];
    m.grants = [{ user_id: STUDENT, plan_id: "cohort", revoked_at: "2026-11-01T00:00:00Z" }];
    expect(await holdsCohort(STUDENT)).toBe(true);
  });
  it("is true for a student placed in a class who has not paid", async () => {
    m.planIds = [];
    m.grants = [];
    m.members = [{ user_id: "uuid-1", left_at: null }];
    expect(await holdsCohort(STUDENT)).toBe(true);
    m.members = [{ user_id: "uuid-1", left_at: "2026-10-01T00:00:00Z" }];
    expect(await holdsCohort(STUDENT)).toBe(false);
  });
  it("is true for a paid seat reservation tied to the account, not yet claimed", async () => {
    m.planIds = [];
    m.grants = [];
    m.seats = [{ clerk_user_id: STUDENT, status: "paid" }];
    expect(await holdsCohort(STUDENT)).toBe(true);
    m.seats = [{ clerk_user_id: STUDENT, status: "started" }];
    expect(await holdsCohort(STUDENT)).toBe(false);
  });
});

describe("HIGH 2: a package that would not count is not sold", () => {
  it("counts with no SAT date, or one still ahead; not once it has passed", async () => {
    const now = new Date("2026-12-02T12:00:00Z");
    expect(await packageWouldCount(STUDENT, now)).toBe(true);
    m.users[0].sat_test_date = "2027-03-13";
    expect(await packageWouldCount(STUDENT, now)).toBe(true);
    m.users[0].sat_test_date = "2026-11-07";
    expect(await packageWouldCount(STUDENT, now)).toBe(false);
  });
});
