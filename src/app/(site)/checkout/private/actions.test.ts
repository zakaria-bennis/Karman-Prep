// Who may open a payment, and which payment may settle it.
import { beforeEach, expect, it, vi } from "vitest";

const m = vi.hoisted(() => ({
  me: "u1" as string | null,
  ready: vi.fn(),
  settle: vi.fn(),
  retrieve: vi.fn(),
  change: vi.fn(),
}));
const ID = "11111111-1111-4111-8111-111111111111";
const TOKEN = "A".repeat(44);
vi.mock("server-only", () => ({}));
vi.mock("@/lib/reserve/buyer", () => ({
  reservingAccount: async () => (m.me ? { clerkId: m.me } : null),
}));
vi.mock("@/lib/tutor-portal/access", () => ({ userIdOf: async (id: string) => id }));
vi.mock("@/lib/integrations/stripe/client", () => ({
  stripe: { checkout: { sessions: { retrieve: m.retrieve } } },
}));
vi.mock("@/lib/private-orders/pay", () => ({ readyToPay: m.ready, settleOrder: m.settle }));
vi.mock("@/lib/private-orders/store", () => ({
  orderById: async (id: string) => ({ id, payer_id: "u1" }),
  orderByLink: async (t: string) =>
    t === "A".repeat(44) ? { id: "link-order", payer_id: null } : null,
  changeUnpaid: m.change,
}));

import { orderPaid, orderReady } from "./actions";

const maya = { self: false, name: "Maya Carter", email: "maya@example.com" };
const give = { student: maya, phone: "(512) 555-0142" };
beforeEach(() => {
  vi.clearAllMocks();
  m.me = "u1";
  m.ready.mockResolvedValue({ ok: true });
  m.settle.mockResolvedValue("paid");
});

it("only the account the order belongs to may pay it, or whoever holds the family's link", async () => {
  expect(await orderReady({ order: ID }, give)).toBe(true);
  expect(await orderReady({ link: TOKEN }, { ...give, student: null })).toBe(true);
  m.ready.mockClear();
  m.me = "somebody-else";
  expect(await orderReady({ order: ID }, give)).toBe(false);
  m.me = null;
  expect(await orderReady({ order: ID }, give)).toBe(false);
  expect(await orderReady({ link: "B".repeat(44) }, give)).toBe(false);
  expect(m.ready).not.toHaveBeenCalled();
});

it("says which field is missing, and refuses a payment with no phone", async () => {
  m.ready.mockResolvedValue({ ok: false, why: "own-email" });
  expect(await orderReady({ order: ID }, give)).toEqual({
    field: "email",
    said: "Enter your student's own email, not yours.",
  });
  m.ready.mockClear();
  expect(await orderReady({ order: ID }, { ...give, phone: "123" })).toBe(false);
  expect(m.ready).not.toHaveBeenCalled();
});

it("settles only a finished payment that is this order's own", async () => {
  const paid = { status: "complete", metadata: { orderId: ID } };
  m.retrieve.mockResolvedValue({ ...paid, metadata: { orderId: "another" } });
  await orderPaid({ order: ID }, "cs_test_12345678901");
  m.retrieve.mockResolvedValue({ ...paid, status: "open" });
  await orderPaid({ order: ID }, "cs_test_12345678901");
  expect(m.settle).not.toHaveBeenCalled();
  m.retrieve.mockResolvedValue(paid);
  expect(await orderPaid({ order: ID }, "cs_test_12345678901")).toMatchObject({ state: "paid" });
  expect(m.settle).toHaveBeenCalledTimes(1);
});
