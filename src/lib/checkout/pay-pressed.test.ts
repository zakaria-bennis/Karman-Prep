// The last question before a card is charged (stillPayable): a page left open while something changed charges nothing.
// Stripe and the database are small fakes; every id is invented.
import { beforeEach, describe, expect, it, vi } from "vitest";

const client = vi.hoisted(() => ({
  stripe: { checkout: { sessions: { retrieve: vi.fn(), expire: vi.fn(async () => ({})) } } },
  createPlanPaySession: vi.fn(async () => ({ id: "cs_test_tap1234567", client_secret: "tap" })),
}));
const rules = vi.hoisted(() => ({ ends: null as string | null }));
const twice = vi.hoisted(() => ({
  added: vi.fn(async (): Promise<{ hours: number; at: number }[]> => []),
}));
const others = vi.hoisted(() => ({ close: vi.fn(async () => true) }));
const family = vi.hoisted(() => ({ connected: true }));
vi.mock("server-only", () => ({}));
vi.mock("@/lib/integrations/stripe/client", () => client);
vi.mock("@/lib/checkout/family-hours", () => ({ closeOthersHours: others.close }));
vi.mock("@/lib/checkout/hours-twice", () => ({ hoursJustAdded: twice.added }));
vi.mock("@/lib/checkout/for-student", () => ({
  connectedStudents: async () => (family.connected ? [{ id: "kid", clerkId: "kid_1" }] : []),
}));
vi.mock("@/lib/checkout/one-checkout", () => ({
  openCheckout: async () => null,
  closeOpenRenewals: async () => {},
}));
vi.mock("@/lib/plans", () => ({ recordPurchaseGrant: vi.fn() }));
vi.mock("@/lib/chat/extras", () => ({ tutorOf: async () => null }));
vi.mock("@/lib/billing/given-back", () => ({ moneyWentBack: async () => false }));
vi.mock("@/lib/billing/stripe-events", () => ({ alertCheckoutSale: async () => {} }));
vi.mock("@/lib/billing/alerts", () => ({ alertUntilSent: async () => {} }));
vi.mock("@/lib/checkout/deposit-line", () => ({
  proBesideSeatLine: async () => null,
  givenProLine: async () => null,
}));
vi.mock("@/lib/checkout/package-rules", () => ({
  holdsCohort: async () => false,
  packageSaleEndsFor: async () => null,
  firstNameOf: async () => "Kim",
  endsOnPaymentLine: async () => rules.ends,
}));
vi.mock("@/lib/supabase/server", () => ({
  createAdminClient: () => ({
    from: () => ({
      select: () => ({
        eq: () => ({ maybeSingle: async () => ({ data: { id: "row_1" }, error: null }) }),
      }),
    }),
  }),
}));

import { planPayment, stillPayable } from "./plan-pay";

const ID = "cs_test_one1234567";
const APP = "https://karmanprep.com";
/** A checkout Stripe holds. */
const session = (over: Record<string, unknown> = {}) => ({
  id: ID,
  status: "open",
  client_secret: "secret_one",
  metadata: { userId: "kid_1", buyerId: "user_1", planId: "private-10" },
  customer: { id: "cus_1", email: "pat@example.com", phone: null },
  ...over,
});
beforeEach(() => {
  vi.clearAllMocks();
  others.close.mockResolvedValue(true);
});

describe("two people buying hours for one student", () => {
  const pack = () =>
    session({
      mode: "payment",
      metadata: { userId: "kid_1", buyerId: "user_1", planId: "private-10" },
    });
  it("says so before paying, and names the student the hours are for", async () => {
    client.stripe.checkout.sessions.retrieve.mockResolvedValue(pack());
    twice.added.mockResolvedValueOnce([{ hours: 10, at: Date.now() }]);
    const pay = await planPayment("user_1", ID, APP);
    expect(pay).toMatchObject({ state: "open", purchases: 1, hours: { student: "Kim" } });
    expect(pay && "added" in pay && pay.added).toContain("10 hours were just added for Kim");
  });
  it("a page made before the other paid loads again instead of charging", async () => {
    client.stripe.checkout.sessions.retrieve.mockResolvedValue(pack());
    expect(await stillPayable("user_1", ID, 0, null)).toBe(true);
    twice.added.mockResolvedValue([{ hours: 10, at: Date.now() }]);
    expect(await stillPayable("user_1", ID, 0, null)).toBe(false);
    expect(await stillPayable("user_1", ID, 1, null)).toBe(true);
    twice.added.mockRejectedValueOnce(new Error("made up"));
    await expect(stillPayable("user_1", ID, 1, null)).rejects.toThrow();
    client.stripe.checkout.sessions.retrieve.mockResolvedValue(
      session({ status: "expired", metadata: pack().metadata, mode: "payment" })
    );
    expect(await stillPayable("user_1", ID, 1, null)).toBe(false);
    twice.added.mockResolvedValue([]);
  });
  it("paying one way closes the page's other way first, and never beside one already paid", async () => {
    const TAP = "cs_test_tap1234567";
    const statuses: Record<string, string> = { [ID]: "open", [TAP]: "open" };
    const { retrieve, expire } = client.stripe.checkout.sessions;
    retrieve.mockImplementation(async (id: string) =>
      session({ id, status: statuses[id], mode: "payment", metadata: pack().metadata })
    );
    expire.mockImplementation((async (id: string) => {
      if (statuses[id] !== "open") throw new Error("made up");
      statuses[id] = "expired";
    }) as never);
    // the card here, a one-tap button on the other device: whichever is asked first closes the other
    expect(await stillPayable("user_1", ID, 0, null, TAP)).toBe(true);
    expect(await stillPayable("user_1", TAP, 0, null, ID)).toBe(false);
    expect(statuses).toEqual({ [ID]: "open", [TAP]: "expired" });
    // the other one went through a moment before
    statuses[TAP] = "complete";
    expect(await stillPayable("user_1", ID, 0, null, TAP)).toBe(false);
    retrieve.mockReset();
  });
  it("so does one left open while the parent disconnected, and it opens no more", async () => {
    client.stripe.checkout.sessions.retrieve.mockResolvedValue(
      session({
        status: "open",
        mode: "payment",
        metadata: { userId: "kid_1", buyerId: "user_1", planId: "private-10" },
      })
    );
    expect(await stillPayable("user_1", ID, 0, null)).toBe(true);
    family.connected = false;
    expect(await stillPayable("user_1", ID, 0, null)).toBe(false);
    expect(await planPayment("user_1", ID, APP)).toMatchObject({
      state: "closed",
      said: "not-connected",
    });
    family.connected = true;
  });
  it("so does one that never said this payment ends a Pro plan bought meanwhile", async () => {
    client.stripe.checkout.sessions.retrieve.mockResolvedValue(pack());
    rules.ends = "Kim's Pro plan ends once this is paid.";
    expect(await stillPayable("user_1", ID, 0, null)).toBe(false);
    expect(await stillPayable("user_1", ID, 0, rules.ends)).toBe(true);
    rules.ends = null;
  });
  it("closes the pages of everyone else who could pay for the same student, and stops when one just paid", async () => {
    client.stripe.checkout.sessions.retrieve.mockResolvedValue(pack());
    expect(await stillPayable("user_1", ID, 0, null)).toBe(true);
    expect(others.close).toHaveBeenCalledWith("kid_1", "user_1");
    others.close.mockResolvedValue(false);
    expect(await stillPayable("user_1", ID, 0, null)).toBe(false);
  });
});
