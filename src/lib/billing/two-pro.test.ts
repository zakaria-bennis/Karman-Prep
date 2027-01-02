// Two people paying for one student's Pro: a second one in its free days ends before it charges; of two paid
// ones the founder is told once, and nothing is canceled.
import { beforeEach, describe, expect, it, vi } from "vitest";
import { fakeDb } from "@/lib/parent/fake-db.testkit";

const m = vi.hoisted(() => ({
  db: null as unknown,
  subs: new Map<string, Record<string, unknown>>(),
  canceled: [] as string[],
  refuse: false,
  alert: vi.fn(
    async (_key: string, _kind: string, _text: { subject: string; lines: string[] }) => {}
  ),
}));
vi.mock("@/lib/supabase/server", () => ({ createAdminClient: () => m.db }));
vi.mock("@/lib/integrations/stripe/client", () => ({
  stripe: {
    subscriptions: {
      retrieve: async (id: string) => m.subs.get(id),
      update: async (id: string, change: object) => {
        m.subs.set(id, { ...m.subs.get(id), ...change });
        return m.subs.get(id);
      },
      cancel: async (id: string) => {
        if (m.refuse) throw new Error("Stripe is down");
        m.canceled.push(id);
        m.subs.set(id, { ...m.subs.get(id), status: "canceled" });
      },
    },
  },
}));
vi.mock("./alerts", () => ({
  alertUntilSent: m.alert,
  buyerOf: async () => ({
    name: "Maya Doe",
    email: "maya@example.com",
    phone: null,
    role: "student",
  }),
}));
import type Stripe from "stripe";
import { alertSecondPro, endSecondTrial } from "./two-pro";

const plan = (id: string, over: Record<string, unknown> = {}) => ({
  user_id: "c-maya",
  plan_id: "pro",
  status: "active",
  stripe_subscription_id: id,
  ...over,
});
const holds = (...subscriptions: Record<string, unknown>[]) =>
  (m.db = fakeDb({ subscriptions }, () => new Date()).db);

beforeEach(() => {
  vi.clearAllMocks();
  m.subs.clear();
  m.canceled = [];
  m.refuse = false;
});

it("tells the founder of a second live Pro, by one key whichever plan is recorded last", async () => {
  holds(plan("sub_kid", { status: "trialing" }), plan("sub_mom"));
  await alertSecondPro("c-maya", "sub_mom");
  await alertSecondPro("c-maya", "sub_kid");
  expect(m.alert.mock.calls.map((c) => c[0])).toEqual([
    "second-pro:sub_kid:sub_mom",
    "second-pro:sub_kid:sub_mom",
  ]);
  expect(m.alert.mock.calls[0][2].subject).toBe("Maya Doe has two Pro plans that both renew");
});

it("says nothing for one plan, an ended one, another student's or the tutor plan", async () => {
  holds(
    plan("sub_mom"),
    plan("sub_old", { status: "canceled" }),
    plan("sub_leo", { user_id: "c-leo" }),
    plan("sub_tutor", { plan_id: "tutor-affiliate" })
  );
  await alertSecondPro("c-maya", "sub_mom");
  expect(m.alert).not.toHaveBeenCalled();
});

it("throws when the founder could not be told, so Stripe sends the event again", async () => {
  holds(plan("sub_kid"), plan("sub_mom"));
  m.alert.mockRejectedValueOnce(new Error("email refused"));
  await expect(alertSecondPro("c-maya", "sub_mom")).rejects.toThrow("email refused");
});

describe("a second plan still in its free days", () => {
  /** One at Stripe; the ones in our own table too are given to `holds`. */
  const sub = (id: string, created: number, over: Record<string, unknown> = {}) => {
    const s = { id, created, status: "trialing", metadata: { term: "quarter" }, ...over };
    m.subs.set(id, s);
    return s as unknown as Stripe.Subscription;
  };

  it("ends, and the first goes on, whichever of the two Stripe tells us about", async () => {
    const first = sub("sub_a", 1);
    const second = sub("sub_b", 2);
    holds(plan("sub_a", { status: "trialing" }));
    expect(await endSecondTrial("c-maya", second)).toBe(true);
    expect(m.canceled).toEqual(["sub_b"]);
    // said again for a page opened later, and nothing more is ended
    expect(
      await endSecondTrial("c-maya", m.subs.get("sub_b") as unknown as Stripe.Subscription)
    ).toBe(true);
    expect(await endSecondTrial("c-maya", first)).toBe(false);
    expect(m.canceled).toEqual(["sub_b"]);
  });

  it("gives way to a paid one, even one begun later", async () => {
    sub("sub_free", 1);
    const paid = sub("sub_paid", 2, { status: "active" });
    holds(plan("sub_free", { status: "trialing" }));
    expect(await endSecondTrial("c-maya", paid)).toBe(false);
    expect(m.canceled).toEqual(["sub_free"]);
  });

  it("is not stopped when it was paid since the page read it", async () => {
    sub("sub_a", 1);
    const read = sub("sub_b", 2);
    m.subs.set("sub_b", { ...m.subs.get("sub_b"), status: "active" });
    holds(plan("sub_a", { status: "trialing" }));
    expect(await endSecondTrial("c-maya", read)).toBe(false);
    expect(m.canceled).toEqual([]);
    expect(m.subs.get("sub_b")?.metadata).toEqual({ second_pro: "" });
  });

  it("two paid ones are never ended here", async () => {
    sub("sub_a", 1, { status: "active" });
    const b = sub("sub_b", 2, { status: "active" });
    holds(plan("sub_a"));
    expect(await endSecondTrial("c-maya", b)).toBe(false);
    expect(m.canceled).toEqual([]);
  });

  it("stays when the other is canceled by the family, but not when it is the 12 months or a seat ends it", async () => {
    const b = sub("sub_b", 2);
    holds(plan("sub_a"));
    sub("sub_a", 1, { cancel_at_period_end: true });
    expect(await endSecondTrial("c-maya", b)).toBe(false);
    sub("sub_a", 1, { status: "active", cancel_at: 99, metadata: { term: "year" } });
    expect(await endSecondTrial("c-maya", b)).toBe(true);
    const c = sub("sub_c", 3);
    sub("sub_a", 1, { cancel_at: 99, metadata: { ends_with_cohort: "cs_1" } });
    expect(await endSecondTrial("c-maya", c)).toBe(true);
  });

  it("is asked for again when Stripe refused the cancel after it was marked", async () => {
    sub("sub_a", 1);
    const b = sub("sub_b", 2);
    holds(plan("sub_a"));
    m.refuse = true;
    await expect(endSecondTrial("c-maya", b)).rejects.toThrow("Stripe is down");
    m.refuse = false;
    const marked = m.subs.get("sub_b") as unknown as Stripe.Subscription;
    expect(await endSecondTrial("c-maya", marked)).toBe(true);
    expect(m.canceled).toEqual(["sub_b"]);
  });
});
