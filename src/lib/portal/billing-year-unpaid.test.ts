// Pro for 12 months whose one payment failed: nothing is paid for, and Stripe keeps trying the card even
// on a plan set to end. Canceling ends the plan and the payment. Invented ids only.
import { beforeEach, expect, it, vi } from "vitest";
import { billingView } from "./billing-model";
import { planStateLine, type PlanState } from "./settings-rules";

const m = vi.hoisted(() => ({
  order: [] as string[],
  saved: [] as { table: string; values: Record<string, unknown> }[],
  retrieve: vi.fn(),
  update: vi.fn(),
  cancel: vi.fn(),
  list: vi.fn(),
  voidInvoice: vi.fn(),
}));
const sync = vi.hoisted(() => vi.fn());
const YEAR_END = 1830556800; // 2028-01-04
const ENDED = 1799020800; // 2027-01-04
const ENDED_ISO = "2027-01-04T00:00:00.000Z";
const row = {
  user_id: "user_student",
  stripe_customer_id: "cus_real",
  stripe_subscription_id: "sub_real",
  plan_id: "pro",
  billing_term: "year",
  status: "past_due",
  current_period_end: new Date(YEAR_END * 1000).toISOString(),
  cancel_at_period_end: true,
  cancel_at: null,
};

vi.mock("server-only", () => ({}));
vi.mock("@/lib/integrations/stripe/client", () => ({
  stripe: {
    subscriptions: { retrieve: m.retrieve, update: m.update, cancel: m.cancel },
    invoices: { list: m.list, voidInvoice: m.voidInvoice },
  },
}));
vi.mock("@/lib/checkout/pro-until-cohort", () => ({
  syncProWithCohort: sync,
  seatEndsYear: async () => null,
}));
vi.mock("./billing-payer", () => ({
  billingFor: async () => ({
    ok: true,
    student: { clerkId: "user_student" },
    viewer: { clerkId: "user_student" },
  }),
  pays: async () => true,
}));
vi.mock("./own-student", () => ({
  portalDb: () => ({
    from: (table: string) => {
      const save = (values: Record<string, unknown>) => (m.saved.push({ table, values }), query);
      const query: Record<string, unknown> = {
        ...{ update: save, insert: save },
        then: (done: (r: unknown) => unknown) => done({ data: [row], error: null }),
      };
      for (const step of ["select", "eq", "is", "order", "limit"]) query[step] = () => query;
      return query;
    },
  }),
}));
const { actionCancelPlan, actionKeepPlan } = await import("./billing-actions");

const sub = (over: Record<string, unknown> = {}) => ({
  id: "sub_real",
  status: "past_due",
  cancel_at_period_end: true,
  cancel_at: null,
  items: { data: [{ current_period_end: YEAR_END }] },
  ...over,
});

beforeEach(() => {
  vi.clearAllMocks();
  m.order.length = 0;
  m.saved.length = 0;
  m.retrieve.mockResolvedValue(sub());
  m.cancel.mockImplementation(async () => {
    m.order.push("cancel");
    return sub({ status: "canceled", ended_at: ENDED });
  });
  m.list.mockResolvedValue({ data: [{ id: "in_open" }] });
  m.voidInvoice.mockImplementation(async () => void m.order.push("void"));
});

it("is never read as paid through", () => {
  expect(billingView(row, { card: null, receipts: [] }).paidThrough).toBeNull();
  const state = { source: "subscription", status: "past_due", endsAt: row.current_period_end };
  expect(planStateLine(state as PlanState)).toBe("Payment due");
});

it("canceling ends the plan, then the payment, and keeps the reason", async () => {
  expect(await actionCancelPlan({ reason: "too_expensive" })).toEqual({
    ...{ ok: true, endsOn: ENDED_ISO, ended: true },
  });
  expect(m.order).toEqual(["cancel", "void"]);
  expect(m.cancel).toHaveBeenCalledExactlyOnceWith("sub_real", {
    cancellation_details: { feedback: "too_expensive" },
  });
  expect(m.voidInvoice).toHaveBeenCalledExactlyOnceWith("in_open");
  expect(m.update).not.toHaveBeenCalled();
  expect(m.saved[0]).toMatchObject({
    table: "subscriptions",
    values: { status: "canceled", current_period_end: ENDED_ISO },
  });
  expect(m.saved[1]).toMatchObject({
    table: "plan_cancellations",
    values: { reason: "too_expensive", ends_at: ENDED_ISO },
  });
});

it("still says the plan ended when only the invoice could not be voided", async () => {
  m.voidInvoice.mockRejectedValueOnce(new Error("Synthetic Stripe outage"));
  expect(await actionCancelPlan({ reason: "other" })).toMatchObject({ ok: true, ended: true });
});

it("changes nothing when Stripe does not end the plan", async () => {
  m.cancel.mockRejectedValueOnce(new Error("Synthetic Stripe outage"));
  expect((await actionCancelPlan({ reason: "other" })).ok).toBe(false);
  expect(m.voidInvoice).not.toHaveBeenCalled();
  expect(m.saved).toEqual([]);
});

it("once the payment went through, canceling ends nothing early", async () => {
  m.retrieve.mockResolvedValue(sub({ status: "active" }));
  expect(await actionCancelPlan({ reason: "other" })).toEqual({
    ...{ ok: true, endsOn: row.current_period_end },
  });
  expect(m.cancel).not.toHaveBeenCalled();
});

it("a plan kept beside a waiting Cohort seat gets its end at the opening again at once", async () => {
  Object.assign(row, { billing_term: "month", status: "active" });
  m.retrieve.mockResolvedValue(sub({ status: "active", cancel_at_period_end: true, metadata: {} }));
  m.update.mockResolvedValue(sub({ status: "active", cancel_at_period_end: false }));
  sync.mockImplementation(async () => void m.order.push(`sync after ${m.saved.length} saved`));
  expect(await actionKeepPlan({})).toMatchObject({ ok: true });
  expect(sync).toHaveBeenCalledExactlyOnceWith("user_student");
  expect(m.order).toEqual(["sync after 1 saved"]);
  Object.assign(row, { billing_term: "year", status: "past_due" });
});

it("cannot be kept into a second year", async () => {
  expect((await actionKeepPlan({})).ok).toBe(false);
  expect(m.update).not.toHaveBeenCalled();
});
