// A disputed payment pauses what it bought, and settling it gives back only what the dispute took, or takes
// it for good. In-memory database, made-up ids, no Stripe.
import type Stripe from "stripe";
import { beforeEach, describe, expect, it, vi } from "vitest";

/** As long as Stripe's own checkout ids are. */
const CS = vi.hoisted(() => `cs_test_${"a1".repeat(29)}`);
const t = vi.hoisted(() => ({
  tables: {} as Record<string, Record<string, unknown>[]>,
  disputes: {} as Record<string, Record<string, unknown>>,
  charge: {} as Record<string, unknown>,
  pi: {} as Record<string, unknown>,
  sub: {} as Record<string, unknown> & { metadata: Record<string, string> },
  /** The Cohort installment plan's subscription, when the payment is one of its installments. */
  installment: null as Record<string, unknown> | null,
  canceled: vi.fn(),
  schedules: vi.fn(async () => ({ data: [] })),
  told: vi.fn(async (_: Record<string, unknown>) => {}),
  alert: vi.fn(async (_k: string, _kind: string, _t: { subject: string; lines: string[] }) => {}),
}));
vi.mock("server-only", () => ({}));
vi.mock("@/lib/supabase/server", async () => {
  const { memorySupabase } = await import("@/test/memory-supabase");
  return { createAdminClient: () => memorySupabase(t.tables).client };
});
vi.mock("@/lib/integrations/stripe/client", () => ({
  stripe: {
    disputes: { retrieve: async (id: string) => t.disputes[id] },
    charges: { retrieve: async () => t.charge },
    paymentIntents: { retrieve: async () => t.pi },
    checkout: { sessions: { list: async () => ({ data: [{ id: CS }] }) } },
    invoicePayments: {
      list: async () => ({
        data: [
          {
            invoice: {
              parent: {
                subscription_details: {
                  subscription: t.installment ? "sub_inst" : "sub_1",
                  metadata: t.installment ? {} : { planId: "pro", userId: "c_kid", term: "month" },
                },
              },
            },
          },
        ],
      }),
    },
    subscriptions: {
      retrieve: async () => t.installment ?? t.sub,
      update: async (_id: string, v: { metadata: Record<string, string> } & object) => {
        t.sub = { ...t.sub, ...v, metadata: { ...t.sub.metadata, ...v.metadata } };
        return t.sub;
      },
      cancel: async (id: string) => (t.canceled(id), {}),
    },
    subscriptionSchedules: { list: t.schedules },
  },
}));
vi.mock("./alerts", () => ({
  alertUntilSent: t.alert,
  buyerOf: async () => ({
    name: "Dana Lee",
    email: "dana@example.com",
    phone: null,
    role: "parent",
  }),
}));
const order = vi.hoisted(() => ({ about: vi.fn(), refunded: vi.fn(async () => {}) }));
vi.mock("@/lib/private-orders/about", () => ({
  aboutOrder: order.about,
  orderRefunded: order.refunded,
}));
vi.mock("@/lib/mail/billing", () => ({}));
vi.mock("@/lib/checkout/parent-pay", () => ({ parentPayer: async () => null }));
vi.mock("@/lib/mail/plan-told", () => ({ disputeTold: t.told }));

import { onDispute } from "./disputes";
import { setCohortPaused } from "./stripe-events";
import { subscriptionRow } from "@/lib/integrations/stripe/subscription-row";

const CREATED = Date.UTC(2026, 11, 28, 12) / 1000;
const MARK = "2026-12-28T12:00:00.000Z";
const dispute = (id: string, status: string, created = CREATED) => {
  t.disputes[id] = {
    ...{ id, status, created, charge: "ch_1", amount: 249500, reason: "product_not_received" },
    evidence_details: { due_by: Date.UTC(2027, 0, 8, 18) / 1000 },
  };
  // as the event saw it, which may be older
  return onDispute({ id, charge: "ch_1", status: "needs_response" } as Stripe.Dispute);
};
const grant = () => t.tables.plan_grants[0];
const said = () => t.alert.mock.lastCall![2];

beforeEach(() => {
  vi.clearAllMocks();
  t.disputes = {};
  t.installment = null;
  t.charge = {
    ...{
      id: "ch_1",
      payment_intent: "pi_1",
      refunded: false,
      amount_refunded: 0,
      customer: "cus_1",
    },
    billing_details: { phone: null },
  };
  t.pi = { id: "pi_1", metadata: { planId: "private-20", userId: "c_kid", buyerId: "c_dana" } };
  t.sub = {
    ...{ id: "sub_1", status: "active", customer: "cus_1" },
    metadata: { userId: "c_kid", planId: "pro", term: "month" },
    items: { data: [{ price: { metadata: {} } }] },
  };
  t.tables = {
    users: [{ id: "kid", clerk_id: "c_kid" }],
    plan_grants: [
      {
        ...{ id: "g1", user_id: "c_kid", plan_id: "private-20", source: "purchase" },
        ...{ source_ref: CS, revoked_at: null },
      },
    ],
    seat_reservations: [],
    subscriptions: [{ stripe_subscription_id: "sub_1", user_id: "c_kid", status: "active" }],
    private_hour_purchases: [
      { stripe_payment_intent_id: "pi_1", amount_cents: 29900, refunded_cents: 0 },
    ],
    bookings: [
      {
        ...{ student_id: "kid", plan_tier: "private", status: "scheduled" },
        scheduled_start: "2099-01-05T18:00:00Z",
      },
    ],
    webhook_events: [],
  };
});

describe("a package", () => {
  it("is held by a record that fits the table's columns (migration 20260514002446)", async () => {
    await dispute("dp_1", "needs_response");
    expect(t.tables.webhook_events).toHaveLength(1);
    const [held] = t.tables.webhook_events as { source: string; event_type: string }[];
    expect(held.source.length).toBeLessThanOrEqual(20);
    expect(held.event_type.length).toBeLessThanOrEqual(60);
  });

  it("is paused at once, and the founder hears by when to answer and what is still booked", async () => {
    await dispute("dp_1", "needs_response");
    expect(grant().revoked_at).toBe(MARK);
    expect(t.alert.mock.lastCall![0]).toBe("dispute:dp_1:held");
    expect(said().subject).toBe("Payment DISPUTED: $2,495, Dana Lee, answer by January 8");
    expect(said().lines.join("\n")).toMatch(/for Private 20[^]*is paused until[^]*still booked/);
    // the payer and the student hear it too (mail/plan-told.ts)
    expect(t.told.mock.calls.at(-1)![0]).toMatchObject({ back: false, clerkId: "c_kid" });
  });

  it("comes back when the bank sides with Karman, however often Stripe says so", async () => {
    await dispute("dp_1", "needs_response");
    await dispute("dp_1", "needs_response");
    await dispute("dp_1", "won");
    await dispute("dp_1", "won");
    expect(grant().revoked_at).toBeNull();
    expect(t.tables.webhook_events).toEqual([]);
    expect(said().lines.join("\n")).toMatch(/stays with Karman[^]*back on/);
  });

  it("stays off when the bank does not", async () => {
    await dispute("dp_1", "needs_response");
    await dispute("dp_1", "lost");
    expect(grant().revoked_at).toBe(MARK);
    expect(said().subject).toContain("Dispute LOST");
  });

  it("is left alone while the bank only asks", async () => {
    await dispute("dp_1", "warning_needs_response");
    expect(grant().revoked_at).toBeNull();
    expect(said().lines.join("\n")).toContain("Nothing was paused");
    await dispute("dp_1", "warning_closed");
    expect(grant().revoked_at).toBeNull();
    expect(said().lines.join("\n")).toContain("Nothing was paused");
    expect(said().lines.join("\n")).not.toContain("back on");
    expect(t.told).not.toHaveBeenCalled();
  });

  it("never gives back what something else took", async () => {
    grant().revoked_at = "2026-12-01T00:00:00.000Z";
    await dispute("dp_1", "needs_response");
    await dispute("dp_1", "won");
    expect(grant().revoked_at).toBe("2026-12-01T00:00:00.000Z");
    // refunded in full while it was disputed
    grant().revoked_at = null;
    await dispute("dp_2", "needs_response");
    t.charge.refunded = true;
    await dispute("dp_2", "won");
    expect(grant().revoked_at).toBe(MARK);
  });

  it("waits for every dispute of it", async () => {
    const later = CREATED + 60;
    await dispute("dp_1", "needs_response");
    await dispute("dp_2", "needs_response", later);
    await dispute("dp_1", "won");
    expect(grant().revoked_at).not.toBeNull();
    await dispute("dp_2", "won", later);
    expect(grant().revoked_at).toBeNull();
  });
});

describe("a Cohort paid in installments", () => {
  beforeEach(() => {
    grant().plan_id = "cohort";
    t.pi.metadata = {};
    t.installment = {
      ...{ id: "sub_inst", status: "active", metadata: {} },
      schedule: { metadata: { planId: "cohort", userId: "c_kid", checkout_session: CS } },
    };
  });

  it("stays paused when another installment is paid, and comes back once the dispute is won", async () => {
    await dispute("dp_1", "needs_response");
    expect(await setCohortPaused(CS, false)).toBe(0);
    expect(grant().revoked_at).toBe(MARK);
    await dispute("dp_1", "won");
    expect(grant().revoked_at).toBeNull();
  });

  it("stays paused after a won dispute while an installment is still not paid", async () => {
    await dispute("dp_1", "needs_response");
    await setCohortPaused(CS, true);
    await dispute("dp_1", "won");
    expect(grant().revoked_at).not.toBeNull();
    expect(await setCohortPaused(CS, false)).toBe(1);
    expect(grant().revoked_at).toBeNull();
  });

  it("a lost installment leaves the seat off, and the founder hears that Stripe still charges the rest", async () => {
    await dispute("dp_1", "needs_response");
    expect(said().lines.join("\n")).toContain("still charges the installments");
    await dispute("dp_1", "lost");
    expect(grant().revoked_at).toBe(MARK);
    expect(t.schedules).not.toHaveBeenCalled();
    expect(said().lines.join("\n")).toMatch(/stays paused[^]*still charges the installments/);
    expect(said().lines.join("\n")).not.toContain("as after a full refund");
  });

  it("a lost deposit stops the installments still to come", async () => {
    t.pi.metadata = { planId: "cohort", term: "installments", userId: "c_kid" };
    await dispute("dp_1", "needs_response");
    expect(said().lines.join("\n")).toContain("still charges the installments");
    expect(t.schedules).not.toHaveBeenCalled();
    await dispute("dp_1", "lost");
    expect(t.schedules).toHaveBeenCalledOnce();
  });
});

describe("Pro", () => {
  beforeEach(() => void (t.pi.metadata = {}));
  const row = () => t.tables.subscriptions[0].status;

  it("is paused, not charged meanwhile, and stays paused when Stripe sends the plan again", async () => {
    await dispute("dp_1", "needs_response");
    expect(row()).toBe("paused");
    expect(t.sub.pause_collection).toEqual({ behavior: "void" });
    expect(subscriptionRow(t.sub as unknown as Stripe.Subscription)?.row.status).toBe("paused");
    await dispute("dp_1", "won");
    expect(row()).toBe("active");
    expect(t.sub.pause_collection).toBe("");
    expect(t.canceled).not.toHaveBeenCalled();
  });

  it("ends when the bank gives the money back", async () => {
    await dispute("dp_1", "needs_response");
    await dispute("dp_1", "lost");
    expect(t.canceled).toHaveBeenCalledExactlyOnceWith("sub_1");
    expect(row()).toBe("canceled");
  });

  it("a school's bill pauses nothing", async () => {
    t.sub.metadata = { school_id: "school_1" };
    vi.spyOn(console, "warn").mockImplementation(() => {});
    await dispute("dp_1", "needs_response");
    expect(row()).toBe("active");
    expect(said().lines.join("\n")).toContain("Nothing on the account was changed");
  });
});

it("extra hours do not count while disputed, and count again once it is won", async () => {
  const { HOURS_KIND } = await import("@/lib/schedule/hours-shared");
  t.pi.metadata = { kind: HOURS_KIND, userId: "c_kid" };
  await dispute("dp_1", "under_review");
  expect(t.tables.private_hour_purchases[0].refunded_cents).toBe(29900);
  await dispute("dp_1", "won");
  expect(t.tables.private_hour_purchases[0].refunded_cents).toBe(0);
});

it("a Private order's alert has its payer and every student, and lost hours wait for nobody", async () => {
  t.pi = { id: "pi_1", metadata: { planId: "private-20", orderId: "o1", hours: "30" } };
  order.about.mockResolvedValue({
    buyer: { name: "Sam Carter", email: "sam@example.com", phone: null, role: "parent" },
    students: ["Student: Maya, maya@example.com", "Student: Leo, leo@example.com, not taken yet"],
    accounts: ["c_kid"],
    booked: async () => ["Maya: Tuesday"],
  });
  await dispute("dp_1", "needs_response");
  const text = said().lines.join("\n");
  for (const part of ["sam@", "maya@", "leo@", "Maya: Tuesday"]) expect(text).toContain(part);
  expect(t.told).toHaveBeenCalledWith(expect.objectContaining({ clerkId: "c_kid" }));
  expect(order.refunded).not.toHaveBeenCalled();
  await dispute("dp_1", "lost");
  expect(order.refunded).toHaveBeenCalledWith("o1", CS);
});
