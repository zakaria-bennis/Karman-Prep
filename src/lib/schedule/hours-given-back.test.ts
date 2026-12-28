import { expect, it, vi } from "vitest";
const h = vi.hoisted(() => ({ cohort: true, rows: [] as Record<string, unknown>[] }));
vi.mock("server-only", () => ({}));
vi.mock("@/lib/checkout/package-rules", () => ({ holdsCohort: async () => h.cohort }));
vi.mock("@/lib/billing/alerts", () => ({
  alertOnce: async () => {},
  alertUntilSent: async () => {},
  buyerOf: async () => ({ name: null, email: null, phone: null, role: null }),
  emailBuyerUntilSent: async () => {},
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
  h.cohort = false;
  charge.refunded = true;
  expect(await hoursPaid("pi_1", "user_1")).toEqual({ refused: "payment-returned" });
  expect(h.rows).toEqual([]);
});
