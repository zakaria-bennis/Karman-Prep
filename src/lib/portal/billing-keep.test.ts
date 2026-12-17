// Keep after "switch to Practice, then cancel" (review of PR 406, 2026-12-17): the switch's note
// stays on the plan until the switch is set again, so a Keep whose switch failed is finished by
// the next try, and the note goes only once the switch is back.
import { beforeEach, expect, it, vi } from "vitest";

const PERIOD_END = 1_798_761_600;
const stripe = vi.hoisted(() => ({
  subscriptions: { retrieve: vi.fn(), update: vi.fn() },
}));
const switchDown = vi.hoisted(() => vi.fn());
const plan = {
  user_id: "user_kid",
  stripe_customer_id: "cus_1",
  stripe_subscription_id: "sub_1",
  plan_id: "pro",
  billing_term: "month",
  status: "active",
  current_period_end: new Date(PERIOD_END * 1000).toISOString(),
  cancel_at_period_end: true,
  cancel_at: null,
};

vi.mock("server-only", () => ({}));
vi.mock("@/lib/integrations/stripe/client", () => ({ stripe }));
vi.mock("./own-student", () => {
  const chain: Record<string, unknown> = {};
  const self = () => chain;
  Object.assign(chain, {
    from: self,
    select: self,
    update: self,
    eq: self,
    is: self,
    order: self,
    limit: self,
    then: (done: (r: unknown) => unknown) => done({ data: [], error: null }),
  });
  return { portalDb: () => chain };
});
vi.mock("./billing-payer", () => ({
  billingFor: async () => ({
    ok: true,
    student: { clerkId: "user_kid" },
    viewer: { clerkId: "user_kid", email: null, parent: false },
  }),
  pays: async () => true,
  notPayer: () => ({ ok: false, error: "no" }),
}));
vi.mock("./billing-stripe", async (real) => ({
  ...(await real<typeof import("./billing-stripe")>()),
  planRow: async () => ({ ...plan }),
  scheduleSwitchDown: switchDown,
}));

const { actionKeepPlan } = await import("./billing-actions");

const sub = (over: Record<string, unknown> = {}) => ({
  id: "sub_1",
  status: "active",
  cancel_at_period_end: false,
  cancel_at: null,
  schedule: null,
  metadata: { switch_after_keep: "practice" },
  items: { data: [{ current_period_end: PERIOD_END }] },
  ...over,
});

beforeEach(() => {
  vi.clearAllMocks();
  stripe.subscriptions.update.mockImplementation(async () => sub());
});

it("a failed switch keeps its note, and the next Keep sets the switch and clears the note", async () => {
  // first try: the renewal comes back on, then setting the switch again fails
  stripe.subscriptions.retrieve.mockResolvedValueOnce(sub({ cancel_at_period_end: true }));
  switchDown.mockRejectedValueOnce(new Error("Stripe was busy"));
  expect((await actionKeepPlan({})).ok).toBe(false);
  expect(stripe.subscriptions.update).toHaveBeenCalledTimes(1);
  expect(stripe.subscriptions.update).toHaveBeenCalledWith("sub_1", {
    cancel_at_period_end: false,
  });

  // the retry: nothing ends any more, but the note is still there, so the switch is finished
  vi.clearAllMocks();
  stripe.subscriptions.retrieve.mockResolvedValueOnce(sub());
  switchDown.mockResolvedValueOnce(new Date(PERIOD_END * 1000).toISOString());
  const kept = await actionKeepPlan({});
  expect(kept).toMatchObject({ ok: true, switchOn: new Date(PERIOD_END * 1000).toISOString() });
  expect(switchDown).toHaveBeenCalledTimes(1);
  expect(stripe.subscriptions.update).toHaveBeenCalledTimes(1);
  expect(stripe.subscriptions.update).toHaveBeenCalledWith("sub_1", {
    metadata: { switch_after_keep: "" },
  });
});

it("a plan whose switch is already back (a schedule) is left alone", async () => {
  stripe.subscriptions.retrieve.mockResolvedValueOnce(sub({ schedule: "sub_sched_1" }));
  expect(await actionKeepPlan({})).toMatchObject({ ok: true, switchOn: null });
  expect(switchDown).not.toHaveBeenCalled();
  expect(stripe.subscriptions.update).not.toHaveBeenCalled();
});
