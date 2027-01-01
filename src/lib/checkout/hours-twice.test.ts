// Two parents buying the same hours: the founder hears of it once, and only when the payers differ.
import { beforeEach, expect, it, vi } from "vitest";
import type Stripe from "stripe";

const m = vi.hoisted(() => ({
  tell: vi.fn(async (..._: unknown[]) => {}),
  grants: [] as Record<string, unknown>[],
  sessions: new Map<string, unknown>(),
}));
vi.mock("server-only", () => ({}));
vi.mock("@/lib/billing/alerts", () => ({
  alertUntilSent: m.tell,
  buyerOf: async (id: string) => ({ name: id, email: null, phone: null }),
}));
vi.mock("@/lib/billing/alert-text", () => ({ about: () => [] }));
vi.mock("@/lib/integrations/stripe/client", () => ({
  stripe: {
    checkout: {
      sessions: {
        retrieve: async (id: string) => {
          if (!m.sessions.has(id)) throw new Error("made up");
          return m.sessions.get(id);
        },
      },
    },
  },
}));
vi.mock("@/lib/school/db", () => ({
  untypedAdmin: () => ({
    from: (table: string) => {
      const done = Promise.resolve({ data: table === "plan_grants" ? m.grants : [], error: null });
      const q: Record<string, unknown> = { then: done.then.bind(done) };
      for (const k of ["select", "eq", "in", "is", "gt"]) q[k] = () => q;
      return q;
    },
  }),
}));
import { tellHoursTwice } from "./hours-twice";

/** `opened`: when its page was opened, in seconds from now. */
const pay = (id: string, buyerId: string, opened = 60) => {
  const s = {
    id,
    created: Date.now() / 1000 + opened,
    metadata: { userId: "Kim", buyerId, planId: "private-10" },
  };
  m.sessions.set(id, s);
  m.grants.push({ plan_id: "private-10", source_ref: id, created_at: new Date().toISOString() });
  return s as unknown as Stripe.Checkout.Session;
};
beforeEach(() => {
  m.tell.mockClear();
  m.grants.length = 0;
});

it("tells the founder when two different people paid, with one key for the pair", async () => {
  // a payment Stripe cannot show does not hide the others
  m.grants.push({ plan_id: "private-20", source_ref: "cs_gone", created_at: "2027-01-01" });
  const one = pay("cs_test_a", "Mum");
  const two = pay("cs_test_b", "Dad");
  await tellHoursTwice(two);
  await tellHoursTwice(one);
  const keys = m.tell.mock.calls.map((c) => c[0]);
  expect(keys).toEqual(["hours-twice:cs_test_a:cs_test_b", "hours-twice:cs_test_a:cs_test_b"]);
  const text = JSON.stringify(m.tell.mock.calls[0][2]);
  for (const part of ["bought Private hours for Kim", "paid by Mum", "paid by Dad"])
    expect(text).toContain(part);
});

it("tells of one person who paid on two pages that were open together", async () => {
  await tellHoursTwice(pay("cs_test_a", "Mum", -60));
  await tellHoursTwice(pay("cs_test_b", "Mum", -50));
  expect(m.tell).toHaveBeenCalledOnce();
  expect(JSON.stringify(m.tell.mock.calls[0][2])).toContain("bought twice for Kim");
});

it("says nothing when the same person buys more, or nobody else bought", async () => {
  await tellHoursTwice(pay("cs_test_a", "Mum"));
  await tellHoursTwice(pay("cs_test_b", "Mum"));
  expect(m.tell).not.toHaveBeenCalled();
});
