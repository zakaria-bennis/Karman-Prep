import { beforeEach, describe, expect, it, vi } from "vitest";

const m = vi.hoisted(() => ({
  /** subscriptions rows for the student, as our records hold them */
  rows: [] as { stripe_subscription_id: string; plan_id: string; status: string }[],
  /** each subscription's status in Stripe */
  stripeStatus: {} as Record<string, string>,
  updates: [] as { id: string; status: string }[],
  retrieve: vi.fn(),
  cancel: vi.fn(),
  alert: vi.fn(async () => {}),
  planIds: [] as string[],
  planFails: false,
}));

vi.mock("server-only", () => ({}));
vi.mock("@/lib/integrations/stripe/client", () => ({
  stripe: { subscriptions: { retrieve: m.retrieve, cancel: m.cancel } },
}));
vi.mock("@/lib/billing/alerts", () => ({ alertOnce: m.alert }));
vi.mock("@/lib/plans", () => ({
  getPlan: async () => {
    if (m.planFails) throw new Error("Synthetic read failure");
    return { planIds: m.planIds };
  },
}));
vi.mock("@/lib/supabase/server", () => ({
  createAdminClient: () => ({
    from: () => {
      let pending: { status: string } | null = null;
      const query = {
        select: () => query,
        eq: (_col: string, value: string) => {
          if (pending) m.updates.push({ id: value, status: pending.status });
          return pending ? Promise.resolve({ error: null }) : query;
        },
        in: async (_col: string, statuses: string[]) => ({
          data: m.rows.filter((r) => statuses.includes(r.status)),
          error: null,
        }),
        update: (row: { status: string }) => {
          pending = row;
          return query;
        },
      };
      return query;
    },
  }),
}));

import { endReplacedPlans, endedLine, holdsCohort, plansEnding } from "./package-rules";

beforeEach(() => {
  vi.clearAllMocks();
  m.rows = [];
  m.stripeStatus = {};
  m.updates = [];
  m.planIds = [];
  m.planFails = false;
  m.retrieve.mockImplementation(async (id: string) => ({ id, status: m.stripeStatus[id] }));
  m.cancel.mockImplementation(async (id: string) => {
    m.stripeStatus[id] = "canceled";
    return { id, status: "canceled" };
  });
});

describe("a paid package ends the renewing plan", () => {
  it("cancels a Pro plan in Stripe at once, with no refund asked for, and records it", async () => {
    m.rows = [{ stripe_subscription_id: "sub_pro", plan_id: "pro", status: "active" }];
    m.stripeStatus = { sub_pro: "active" };
    expect(await endReplacedPlans("user_1", "cs_paid")).toEqual(["Pro"]);
    expect(m.cancel).toHaveBeenCalledTimes(1);
    const [id, params] = m.cancel.mock.calls[0];
    expect(id).toBe("sub_pro");
    // Stripe's default cancel: ends now, no proration credit, no final invoice
    expect(params).not.toHaveProperty("prorate");
    expect(params).not.toHaveProperty("invoice_now");
    expect(m.updates).toEqual([{ id: "sub_pro", status: "canceled" }]);
  });

  it("is safe to run twice: a plan already cancelled is not cancelled again", async () => {
    m.rows = [{ stripe_subscription_id: "sub_pro", plan_id: "pro", status: "active" }];
    m.stripeStatus = { sub_pro: "canceled" };
    expect(await endReplacedPlans("user_1", "cs_paid")).toEqual(["Pro"]);
    expect(m.cancel).not.toHaveBeenCalled();
    // and once our records say cancelled, there is nothing left to do
    m.rows[0].status = "canceled";
    expect(await endReplacedPlans("user_1", "cs_paid")).toEqual([]);
  });

  it("counts a cancel the payment page and the webhook raced for as done, with no alert", async () => {
    m.rows = [{ stripe_subscription_id: "sub_pro", plan_id: "pro", status: "active" }];
    m.stripeStatus = { sub_pro: "active" };
    // the other caller's cancel lands between our look and our cancel
    m.cancel.mockImplementation(async (id: string) => {
      m.stripeStatus[id] = "canceled";
      throw new Error("Synthetic: already cancelled");
    });
    expect(await endReplacedPlans("user_1", "cs_paid")).toEqual(["Pro"]);
    expect(m.alert).not.toHaveBeenCalled();
    expect(m.updates).toEqual([{ id: "sub_pro", status: "canceled" }]);
  });

  it("leaves other plans alone: a tutor plan, or one already ended", async () => {
    m.rows = [
      { stripe_subscription_id: "sub_t", plan_id: "tutor-affiliate", status: "active" },
      { stripe_subscription_id: "sub_old", plan_id: "practice", status: "canceled" },
    ];
    expect(await endReplacedPlans("user_1", "cs_paid")).toEqual([]);
    expect(m.cancel).not.toHaveBeenCalled();
  });

  it("throws and alerts the founder once when Stripe refuses, recording nothing", async () => {
    m.rows = [{ stripe_subscription_id: "sub_p", plan_id: "practice", status: "past_due" }];
    m.stripeStatus = { sub_p: "past_due" };
    m.cancel.mockRejectedValue(new Error("Synthetic Stripe failure"));
    await expect(endReplacedPlans("user_1", "cs_paid")).rejects.toThrow("Synthetic Stripe failure");
    expect(m.alert).toHaveBeenCalledWith(
      "plan-cancel:sub_p",
      "plan-cancel-failed",
      expect.objectContaining({ subject: expect.any(String) })
    );
    expect(m.updates).toEqual([]);
  });

  it("names the plan a package will end, for the receipt, and words the line", async () => {
    m.rows = [{ stripe_subscription_id: "sub_p", plan_id: "practice", status: "active" }];
    expect(await plansEnding("user_1")).toEqual(["Practice"]);
    expect(endedLine(["Practice"])).toBe(
      "Your Practice plan has ended, so you won't be billed for it again. Private includes everything in it."
    );
    expect(endedLine([])).toBeNull();
  });
});

describe("the Cohort check", () => {
  it("reads the student's plans, and fails loudly rather than guess", async () => {
    m.planIds = ["cohort"];
    expect(await holdsCohort("user_1")).toBe(true);
    m.planIds = ["pro", "private-10"];
    expect(await holdsCohort("user_1")).toBe(false);
    m.planFails = true;
    await expect(holdsCohort("user_1")).rejects.toThrow();
  });
});
