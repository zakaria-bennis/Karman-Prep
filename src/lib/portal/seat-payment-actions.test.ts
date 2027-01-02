// A student who paid for their own Cohort seat reaches its card; nobody else's seat is ever opened.
import { beforeEach, expect, it, vi } from "vitest";
import { fakeDb } from "@/lib/parent/fake-db.testkit";

const m = vi.hoisted(() => ({
  db: null as unknown,
  open: vi.fn(async (_customer: string) => "https://stripe.test/p"),
}));
vi.mock("server-only", () => ({}));
const charge = { id: "ch_1", created: 1_800_000_000, amount: 9500, paid: true, receipt_url: "r" };
vi.mock("@/lib/integrations/stripe/client", () => ({
  stripe: { charges: { list: async () => ({ data: [charge, { ...charge, paid: false }] }) } },
}));
vi.mock("@/lib/school/db", () => ({ untypedAdmin: () => m.db }));
vi.mock("@/lib/billing-portal/stripe", () => ({ customerPortalUrl: m.open }));
const who = { ok: true, student: { clerkId: "c-ines" } };
vi.mock("./own-student", () => ({ ownStudent: async () => who, viewedStudent: async () => who }));
import { actionSeatBilling, actionSeatPayments } from "./seat-payment-actions";

const seat = (over: Record<string, unknown> = {}) => ({
  ...{ clerk_user_id: "c-ines", status: "paid", stripe_customer_id: "cus_seat" },
  ...{ details: { buyer: "c-ines" }, payment_option: "installments" },
  ...{ paid_at: new Date().toISOString(), program_id: null },
  ...over,
});
const holds = (...seat_reservations: Record<string, unknown>[]) =>
  (m.db = fakeDb({ seat_reservations }, () => new Date()).db);
beforeEach(() => vi.clearAllMocks());

it("says what is still to come after the deposit, and opens that seat's own card", async () => {
  holds(seat());
  expect(await actionSeatPayments()).toMatchObject({
    seat: {
      toCome: expect.stringMatching(/^3 payments of \$300 to come/),
      receipts: [{ cents: 9500, url: "r" }],
    },
  });
  expect(await actionSeatBilling()).toMatchObject({ ok: true });
  expect(m.open.mock.calls[0][0]).toBe("cus_seat");
});

it("paid in full: nothing is to come, and the receipts still open", async () => {
  holds(seat({ payment_option: "full" }));
  expect(await actionSeatPayments()).toMatchObject({
    seat: { toCome: null, receipts: [{ id: "ch_1" }] },
  });
});

it("a seat a parent paid for is theirs: nothing is shown or opened", async () => {
  holds(seat({ details: { buyer: "c-dana" } }));
  expect(await actionSeatPayments()).toEqual({ ok: true, seat: null });
  expect(await actionSeatBilling()).toMatchObject({ ok: false });
  expect(m.open).not.toHaveBeenCalled();
});
