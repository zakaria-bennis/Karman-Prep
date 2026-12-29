import { expect, it, vi } from "vitest";
const h = vi.hoisted(() => ({
  cohort: true,
  rows: [] as Record<string, unknown>[],
  told: [] as string[],
}));
vi.mock("server-only", () => ({}));
vi.mock("@/lib/checkout/package-rules", () => ({ holdsCohort: async () => h.cohort }));
vi.mock("@/lib/billing/alerts", () => ({
  alertOnce: async () => {},
  alertUntilSent: async (key: string) => void h.told.push(key),
  buyerOf: async () => ({ name: null, email: null, phone: null, role: null }),
  emailBuyerUntilSent: async (key: string) => void h.told.push(key),
}));
import { hoursPriceCents } from "@/lib/schedule/hours-shared";
const charge = { refunded: false, amount_refunded: 0 };
vi.mock("@/lib/integrations/stripe/client", () => ({
  getOrCreateCustomer: vi.fn(),
  stripe: {
    paymentIntents: {
      retrieve: async () => ({
        id: "pi_1",
        status: "succeeded",
        amount_received: hoursPriceCents(5),
        receipt_email: null,
        latest_charge: charge,
        metadata: { kind: "private_hours", userId: "user_1", hours: "5" },
      }),
    },
  },
}));
vi.mock("@/lib/supabase/server", () => ({
  createAdminClient: () => ({
    from: (t: string) => {
      const q = {
        select: () => q,
        eq: () => q,
        maybeSingle: async () => ({
          data: t === "users" ? { id: "u1", email: null } : null,
          error: null,
        }),
        upsert: async (r: Record<string, unknown>) => (h.rows.push(r), { error: null }),
      };
      return q;
    },
  }),
}));
import { hoursPaid } from "@/lib/schedule/hours";
import { HOURS_KIND } from "@/lib/schedule/hours-shared";
it("hours are added only while their payment stands", async () => {
  expect(HOURS_KIND).toBeTruthy();
  expect(await hoursPaid("pi_1", "user_1")).toEqual({ refused: "cohort-refund" });
  charge.refunded = true;
  for (const held of [true, false]) {
    h.cohort = held;
    h.told.length = 0;
    expect(await hoursPaid("pi_1", "user_1")).toEqual({ refused: "payment-returned" });
    // the founder hears that it went back, and the buyer is promised no other refund
    expect(h.told).toEqual(["given-back:pi_1"]);
  }
  expect(h.rows).toEqual([]);
});
