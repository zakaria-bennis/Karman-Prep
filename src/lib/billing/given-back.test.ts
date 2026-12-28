// A reserved Cohort seat by its checkout: whether its payment stands, and what the founder hears. Made-up ids.
import { beforeEach, expect, it, vi } from "vitest";
const m = vi.hoisted(() => ({
  charge: { refunded: false, disputed: false } as Record<string, unknown>,
  alert: vi.fn(async (_key: string, _kind: string, _text: unknown) => undefined),
  disputes: [{ status: "needs_response" }],
  session: vi.fn(async (_id: string) => ({ payment_intent: "pi_1" })),
}));
vi.mock("@/lib/integrations/stripe/client", () => ({
  stripe: {
    checkout: { sessions: { retrieve: m.session } },
    disputes: { list: async () => ({ data: m.disputes }) },
    paymentIntents: { retrieve: async () => ({ latest_charge: m.charge }) },
  },
}));
vi.mock("./alerts", () => ({ alertUntilSent: m.alert }));
import { seatWentBack } from "./given-back";

beforeEach(() => void vi.clearAllMocks());

it("a seat whose payment stands, a part of it refunded or not", async () => {
  m.charge = { refunded: false, disputed: false, amount_refunded: 100 };
  expect(await seatWentBack("cs_1")).toBe(false);
  // paid another way: there is no checkout to ask about
  expect(await seatWentBack(null)).toBe(false);
  expect(m.session).toHaveBeenCalledOnce();
  expect(m.alert).not.toHaveBeenCalled();
});

it.each([{ refunded: true }, { disputed: true }])("one that went back: %o", async (gone) => {
  m.charge = { refunded: false, disputed: false, ...gone };
  expect(await seatWentBack("cs_1")).toBe(true);
  // the same key as Stripe's own message uses, so the founder hears once
  expect(m.alert).toHaveBeenCalledExactlyOnceWith(
    "given-back:cs_1",
    "given-back",
    expect.anything()
  );
  // an alert that cannot be sent never changes the answer
  vi.spyOn(console, "error").mockImplementation(() => {});
  m.alert.mockRejectedValueOnce(new Error("made-up failure"));
  expect(await seatWentBack("cs_1")).toBe(true);
});

it("a dispute Karman won, or a bank's question, took no money", async () => {
  m.charge = { refunded: false, disputed: true };
  for (const status of ["won", "warning_closed", "warning_needs_response"]) {
    m.disputes = [{ status }];
    expect(await seatWentBack("cs_1")).toBe(false);
  }
  m.disputes = [{ status: "won" }, { status: "lost" }];
  expect(await seatWentBack("cs_1")).toBe(true);
  m.disputes = [{ status: "needs_response" }];
});

it("a seat already added to the account is never said to be not added", async () => {
  m.charge = { refunded: false, disputed: true };
  expect(await seatWentBack("cs_1", async () => true)).toBe(true);
  expect(m.alert).not.toHaveBeenCalled();
  expect(await seatWentBack("cs_1", async () => false)).toBe(true);
  expect(m.alert).toHaveBeenCalledOnce();
});
