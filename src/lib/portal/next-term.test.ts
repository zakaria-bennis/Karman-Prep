// Pro's length changes at the next payment, and never charges twice (next-term.ts, term-actions.ts).
import { beforeEach, describe, expect, it, vi } from "vitest";
import type Stripe from "stripe";

const t = vi.hoisted(() => ({
  row: null as Record<string, unknown> | null,
  pays: true,
  stripe: {
    subscriptions: { retrieve: vi.fn(), update: vi.fn(async () => ({})) },
    subscriptionSchedules: { create: vi.fn(), update: vi.fn(), release: vi.fn(async () => ({})) },
  },
}));
vi.mock("server-only", () => ({}));
vi.mock("@/lib/integrations/stripe/client", () => ({
  stripe: t.stripe,
  getCheckoutPrice: async (s: { term: string }) => ({ id: `price_${s.term}` }),
}));
vi.mock("./billing-payer", () => ({
  billingFor: async () => ({
    ok: true,
    student: { clerkId: "s1" },
    viewer: { clerkId: "s1", email: null, parent: false },
  }),
  pays: async () => t.pays,
  notPayer: () => ({ ok: false, error: "Your parent pays" }),
}));
vi.mock("./billing-stripe", async (real) => ({
  ...(await real<typeof import("./billing-stripe")>()),
  planRow: async () => t.row,
}));
const after = vi.hoisted(() => ({
  saved: vi.fn(async (_to: object) => ({ error: null })),
  sync: vi.fn(),
}));
vi.mock("./own-student", () => ({
  portalDb: () => ({
    from: () => ({ update: (to: object) => ({ eq: () => after.saved(to) }) }),
  }),
}));
vi.mock("@/lib/checkout/pro-until-cohort", () => ({ syncProWithCohort: after.sync }));

import { dropTermChange, nextTermOf, settleTermChange } from "./next-term";
import { actionChangeTerm } from "./term-actions";

const END = Date.UTC(2027, 3, 4) / 1000;
const sub = (over: Record<string, unknown> = {}) =>
  ({
    id: "sub_1",
    status: "active",
    metadata: {},
    schedule: null,
    cancel_at_period_end: false,
    cancel_at: null,
    trial_end: null,
    items: { data: [{ id: "si_1", price: { id: "price_old" }, current_period_end: END }] },
    ...over,
  }) as unknown as Stripe.Subscription;

beforeEach(() => {
  vi.clearAllMocks();
  t.pays = true;
  t.row = {
    user_id: "s1",
    plan_id: "pro",
    billing_term: "month",
    status: "active",
    stripe_subscription_id: "sub_1",
    stripe_customer_id: "cus_1",
    current_period_end: new Date(END * 1000).toISOString(),
    cancel_at_period_end: false,
    cancel_at: null,
  };
  t.stripe.subscriptions.retrieve.mockResolvedValue(sub());
  t.stripe.subscriptionSchedules.create.mockResolvedValue({
    id: "sched_1",
    phases: [{ start_date: END - 100 }],
  });
  t.stripe.subscriptionSchedules.update.mockResolvedValue({});
});

describe("another length for Pro", () => {
  it("starts when the time paid for runs out, with nothing charged now", async () => {
    expect(await actionChangeTerm({ term: "quarter" })).toEqual({ ok: true });
    const [id, plan] = t.stripe.subscriptionSchedules.update.mock.calls[0]!;
    expect(id).toBe("sched_1");
    expect(plan).toMatchObject({ end_behavior: "release", proration_behavior: "none" });
    expect(plan.phases[0]).toMatchObject({ end_date: END, items: [{ price: "price_old" }] });
    expect(plan.phases[1]).toMatchObject({
      items: [{ price: "price_quarter" }],
      duration: { interval: "month", interval_count: 3 },
      proration_behavior: "none",
    });
    // the plan itself is not moved to the new price today
    expect(JSON.stringify(t.stripe.subscriptions.update.mock.calls)).not.toContain("items");
    expect(t.stripe.subscriptions.update).toHaveBeenLastCalledWith("sub_1", {
      metadata: { next_term: "quarter" },
    });
  });
  it("in the free days, is simply the first payment", async () => {
    t.row!.status = "trialing";
    t.stripe.subscriptions.retrieve.mockResolvedValue(sub({ status: "trialing", trial_end: END }));
    expect(await actionChangeTerm({ term: "year" })).toEqual({ ok: true });
    expect(t.stripe.subscriptionSchedules.create).not.toHaveBeenCalled();
    expect(t.stripe.subscriptions.update).toHaveBeenCalledWith(
      "sub_1",
      expect.objectContaining({ trial_end: END, proration_behavior: "none" })
    );
    // and a waiting Cohort seat is held against the new length before the page reads the plan again
    expect(after.saved).toHaveBeenCalledWith({ billing_term: "year" });
    expect(after.sync).toHaveBeenCalledWith("s1");
  });
  it("is taken back by the length they have", async () => {
    t.stripe.subscriptions.retrieve.mockResolvedValue(
      sub({ schedule: "sched_0", metadata: { next_term: "year" } })
    );
    expect(await actionChangeTerm({ term: "month" })).toEqual({ ok: true });
    expect(t.stripe.subscriptionSchedules.release).toHaveBeenCalledWith("sched_0");
    expect(t.stripe.subscriptionSchedules.create).not.toHaveBeenCalled();
  });
  it("is let go of when Stripe takes only half of it", async () => {
    t.stripe.subscriptionSchedules.update.mockRejectedValue(new Error("no"));
    expect(await actionChangeTerm({ term: "year" })).toMatchObject({ ok: false });
    expect(t.stripe.subscriptionSchedules.release).toHaveBeenCalledWith("sched_1");
    expect(t.stripe.subscriptions.update).not.toHaveBeenCalled();
  });
  it("is refused to anyone else, and on a plan that owes, ends or never renews", async () => {
    t.pays = false;
    expect(await actionChangeTerm({ term: "year" })).toMatchObject({ ok: false });
    t.pays = true;
    for (const over of [{ status: "past_due" }, { cancel_at_period_end: true }]) {
      t.stripe.subscriptions.retrieve.mockResolvedValue(sub(over));
      expect(await actionChangeTerm({ term: "year" })).toMatchObject({ ok: false });
    }
    t.row!.billing_term = "year";
    t.stripe.subscriptions.retrieve.mockResolvedValue(sub());
    expect(await actionChangeTerm({ term: "month" })).toMatchObject({ ok: false });
    expect(await actionChangeTerm({ term: "week" })).toMatchObject({ ok: false });
    expect(t.stripe.subscriptionSchedules.create).not.toHaveBeenCalled();
  });
});

describe("once the new length has begun", () => {
  const waits = sub({ schedule: { id: "sched_1" }, metadata: { next_term: "year" } });
  it("the schedule is let go of, so the plan can be set to end", async () => {
    expect(nextTermOf(waits, "month")).toBe("year");
    expect(nextTermOf(waits, "year")).toBeNull();
    await settleTermChange(waits, "month");
    expect(t.stripe.subscriptionSchedules.release).not.toHaveBeenCalled();
    await settleTermChange(waits, "year");
    expect(t.stripe.subscriptionSchedules.release).toHaveBeenCalledWith("sched_1");
  });
  it("a schedule that is not ours is never touched", async () => {
    await dropTermChange(sub({ schedule: "sched_cohort" }));
    expect(t.stripe.subscriptionSchedules.release).not.toHaveBeenCalled();
  });
});
