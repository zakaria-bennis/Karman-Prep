// The founder's payment link: admins only, and every number checked again on the server.
import { beforeEach, expect, it, vi } from "vitest";

const m = vi.hoisted(() => ({
  admin: true,
  make: vi.fn(),
  order: vi.fn(),
  change: vi.fn(),
  expire: vi.fn(),
  retrieve: vi.fn(),
  mail: vi.fn(),
}));
vi.mock("server-only", () => ({}));
vi.mock("@/lib/auth/admin-guard", () => {
  class AdminRequiredError extends Error {}
  return {
    AdminRequiredError,
    requireAdmin: async () => {
      if (!m.admin) throw new AdminRequiredError("no");
    },
  };
});
vi.mock("@/lib/calls/store", () => ({ zoneOfFamily: async () => "America/New_York" }));
vi.mock("@/lib/integrations/stripe/client", () => ({
  stripe: { checkout: { sessions: { expire: m.expire, retrieve: m.retrieve } } },
}));
vi.mock("@/lib/private-orders/store", () => ({
  makeLink: m.make,
  orderById: m.order,
  changeUnpaid: m.change,
  linkOver: (o: { canceled_at: string | null }) => !!o.canceled_at,
}));
vi.mock("@/lib/private-orders/tell", () => ({ mailLink: m.mail }));

import { endPaymentLink, mailPaymentLink, makePaymentLink, type NewLinkForm } from "./link-actions";

const ID = "11111111-1111-4111-8111-111111111111";
const form = (over: Partial<NewLinkForm> = {}): NewLinkForm => ({
  payer: { name: "Dana Carter", email: "dana@example.com", phone: "(512) 555-0142" },
  students: [{ name: "Maya Carter", email: "maya@example.com" }],
  hours: 30,
  off: { percent: 10 },
  first: null,
  ...over,
});
beforeEach(() => {
  vi.clearAllMocks();
  m.admin = true;
  m.make.mockResolvedValue({ id: ID });
  m.order.mockResolvedValue({
    id: ID,
    made_for: "link",
    paid_checkout: null,
    canceled_at: null,
    checkout_id: "cs_1",
    tap_id: "cs_2",
  });
  m.change.mockResolvedValue({ id: ID });
  m.expire.mockResolvedValue({});
  m.mail.mockResolvedValue(true);
});

it("makes it from what he typed, the first session read as Central", async () => {
  expect(await makePaymentLink(form({ first: { day: "2099-01-10", time: "16:00" } }))).toEqual({
    ok: true,
  });
  expect(m.make).toHaveBeenCalledWith(
    expect.objectContaining({
      hours: 30,
      off: { percent: 10 },
      firstSession: Date.parse("2099-01-10T22:00:00Z"),
    })
  );
});

it.each<[string, Partial<NewLinkForm>]>([
  ["half an hour", { hours: 1.5 }],
  ["no hours", { hours: NaN }],
  ["too many hours", { hours: 5000 }],
  ["all of it off", { off: { percent: 100 } }],
  ["money added on", { off: { cents: -5 } }],
  ["no student", { students: [] }],
  ["a name that is not one", { students: [{ name: "12", email: "maya@example.com" }] }],
  ["the parent's email", { students: [{ name: "Maya Carter", email: "DANA@example.com" }] }],
  ["one email twice", { students: [form().students[0], form().students[0]] }],
  ["a session behind us", { first: { day: "2020-01-10", time: "16:00" } }],
])("refuses %s", async (_, over) => {
  expect(await makePaymentLink(form(over))).toMatchObject({ ok: false });
  expect(m.make).not.toHaveBeenCalled();
});

it("does nothing for anybody but an admin", async () => {
  m.admin = false;
  for (const work of [makePaymentLink(form()), endPaymentLink(ID), mailPaymentLink(ID)])
    expect(await work).toEqual({ ok: false, error: "Admins only." });
  for (const f of [m.make, m.change, m.expire, m.mail]) expect(f).not.toHaveBeenCalled();
});

it("turning it off closes the payment pages already open", async () => {
  expect(await endPaymentLink(ID)).toEqual({ ok: true });
  expect(m.expire.mock.calls.flat()).toEqual(["cs_1", "cs_2"]);
  m.order.mockResolvedValue({ id: ID, made_for: "link", paid_checkout: "cs_1", canceled_at: null });
  expect(await endPaymentLink(ID)).toMatchObject({ ok: false });
  expect(await mailPaymentLink(ID)).toMatchObject({ ok: false });
});

it("refuses to turn it off when a payment is already on its way", async () => {
  vi.spyOn(console, "error").mockImplementation(() => {});
  m.expire.mockRejectedValue(new Error("not open"));
  // paid by card, or sent from a bank and not there yet
  for (const payment_status of ["paid", "unpaid"]) {
    m.retrieve.mockResolvedValue({ status: "complete", payment_status, payment_intent: null });
    expect(await endPaymentLink(ID)).toEqual({
      ok: false,
      error: "A payment is already on its way, so this link can't be turned off.",
    });
  }
  // Stripe did not answer: nothing is known, so nothing is turned off
  m.retrieve.mockRejectedValue(new Error("down"));
  expect(await endPaymentLink(ID)).toMatchObject({ ok: false });
  expect(m.change).not.toHaveBeenCalled();
  m.retrieve.mockResolvedValue({ status: "expired" });
  expect(await endPaymentLink(ID)).toEqual({ ok: true });
});
