// Keep after "switch to Practice, then cancel" (reviews of PR 406, 2026-12-17): a Keep whose switch
// fails puts the end back, so nothing has changed and the page still offers Keep; the note goes
// only once the switch is back, and counts only in the paid period it was written in.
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
  metadata: { switch_after_keep: `practice:${PERIOD_END}` },
  items: { data: [{ current_period_end: PERIOD_END }] },
  ...over,
});

beforeEach(() => {
  vi.clearAllMocks();
  stripe.subscriptions.update.mockImplementation(async () => sub());
});

it("a failed switch puts the end back, and the next Keep sets the switch and clears the note", async () => {
  // first try: the renewal comes back on, setting the switch again fails, so the end goes back on
  stripe.subscriptions.retrieve.mockResolvedValueOnce(sub({ cancel_at_period_end: true }));
  switchDown.mockRejectedValueOnce(new Error("Stripe was busy"));
  expect((await actionKeepPlan({})).ok).toBe(false);
  expect(stripe.subscriptions.update.mock.calls).toEqual([
    ["sub_1", { cancel_at_period_end: false }],
    ["sub_1", { cancel_at_period_end: true }],
  ]);

  // the retry: still set to end, with the note, so Keep runs again and finishes the switch
  vi.clearAllMocks();
  stripe.subscriptions.retrieve.mockResolvedValueOnce(sub({ cancel_at_period_end: true }));
  switchDown.mockResolvedValueOnce(new Date(PERIOD_END * 1000).toISOString());
  const kept = await actionKeepPlan({});
  expect(kept).toMatchObject({ ok: true, switchOn: new Date(PERIOD_END * 1000).toISOString() });
  expect(switchDown).toHaveBeenCalledTimes(1);
  expect(stripe.subscriptions.update).toHaveBeenLastCalledWith("sub_1", {
    metadata: { switch_after_keep: "" },
  });
});

it("a switch still unset after a failed Keep is finished by the next Keep", async () => {
  // the end is already off (putting it back failed), the note is there
  stripe.subscriptions.retrieve.mockResolvedValueOnce(sub());
  switchDown.mockResolvedValueOnce(new Date(PERIOD_END * 1000).toISOString());
  expect(await actionKeepPlan({})).toMatchObject({ ok: true });
  expect(switchDown).toHaveBeenCalledTimes(1);
});

it("an old note from a paid period since renewed never sets a switch", async () => {
  stripe.subscriptions.retrieve.mockResolvedValueOnce(
    sub({ metadata: { switch_after_keep: `practice:${PERIOD_END - 2_592_000}` } })
  );
  expect(await actionKeepPlan({})).toMatchObject({ ok: true, switchOn: null });
  expect(switchDown).not.toHaveBeenCalled();
  // a note written before notes carried their period counts only while that cancel stands
  stripe.subscriptions.retrieve.mockResolvedValueOnce(
    sub({ metadata: { switch_after_keep: "practice" } })
  );
  expect(await actionKeepPlan({})).toMatchObject({ ok: true, switchOn: null });
  expect(switchDown).not.toHaveBeenCalled();
});

it("a plan whose switch is already back (a schedule) is left alone", async () => {
  stripe.subscriptions.retrieve.mockResolvedValueOnce(sub({ schedule: "sub_sched_1" }));
  expect(await actionKeepPlan({})).toMatchObject({ ok: true, switchOn: null });
  expect(switchDown).not.toHaveBeenCalled();
  expect(stripe.subscriptions.update).not.toHaveBeenCalled();
});
