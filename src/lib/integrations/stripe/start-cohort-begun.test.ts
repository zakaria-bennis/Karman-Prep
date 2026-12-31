// A Cohort seat paid in the app once its first class has begun: the payment page says it has no guarantee, and a page
// opened before that class closes as it begins (founder, 2026-12-31).
import { beforeEach, expect, it, vi } from "vitest";

const m = vi.hoisted(() => ({
  open: vi.fn(async (_: { notice: string | null; expiresAt?: number }) => ({ url: "https://x" })),
  firstClass: async (): Promise<string | null> => null,
  ends: null as string | null,
}));
vi.mock("server-only", () => ({}));
vi.mock("next/server", () => ({ after: vi.fn() }));
vi.mock("@clerk/nextjs/server", () => ({
  currentUser: async () => ({ primaryEmailAddress: { emailAddress: "mari@example.com" } }),
}));
vi.mock("./client", () => ({
  createCheckoutSession: m.open,
  createPlanPaySession: vi.fn(),
  findCustomer: async () => null,
  getCheckoutPrice: async () => ({ id: "price_1" }),
  getOrCreateCustomer: async () => ({ id: "cus_1" }),
}));
vi.mock("@/lib/analytics/server", () => ({ trackServer: vi.fn() }));
vi.mock("@/lib/plans", () => ({ getPlan: async () => ({ planId: "free", sources: [] }) }));
vi.mock("@/lib/plans/cohort-deposits", () => ({
  classStartDay: async () => null,
  firstSessionOf: () => m.firstClass(),
}));
vi.mock("@/lib/checkout/one-checkout", () => ({ openRenewal: async () => null }));
vi.mock("@/lib/checkout/deposit-line", () => ({ seatOpensLine: async () => null }));
vi.mock("@/lib/reserve/hours-first", () => ({ ownHoursFirst: async () => null }));
vi.mock("@/lib/checkout/package-rules", () => ({
  boughtCohort: async () => false,
  endsOnPaymentLine: async () => m.ends,
}));
vi.mock("@/lib/supabase/server", () => ({
  createAdminClient: () => ({
    from: (table: string) => {
      const row = {
        users: { id: "u1", role: "student" },
        cohort_members: {
          cohort_id: "44444444-4444-4444-8444-444444444444",
          joined_at: "2027-03-01T00:00:00Z",
          cohort: { status: "active", sat_date: "2027-06-05", ended_at: null, archived_at: null },
        },
      }[table];
      const q = {
        select: () => q,
        eq: () => q,
        is: () => q,
        order: () => q,
        maybeSingle: async () => ({ data: row ?? null, error: null }),
        then: (done: (v: unknown) => unknown) => done({ data: [], error: null }),
      };
      return q;
    },
  }),
}));
import { startCheckout } from "./start-checkout";

const FIRST = "2027-04-05T22:00:00Z";
const opened = async (at: string) => {
  m.open.mockClear();
  vi.setSystemTime(new Date(at));
  await startCheckout("user_1", {
    plan: "cohort",
    cohortId: "44444444-4444-4444-8444-444444444444",
  });
  return m.open.mock.calls[0]?.[0];
};
beforeEach(() => {
  vi.useFakeTimers({ toFake: ["Date"] });
  Object.assign(m, { ends: null, firstClass: async () => FIRST });
});

it("says it from the moment the first class begins, beside what the page says already", async () => {
  m.ends = "Your Pro plan ends today.";
  expect((await opened(FIRST)).notice).toBe(
    "This Cohort has already begun, so the score guarantee does not cover it. Your Pro plan ends today."
  );
});

it("closes a page opened before the first class as that class begins", async () => {
  const before = await opened("2027-04-05T18:00:00Z");
  expect(before.notice).toBeNull();
  expect(before.expiresAt).toBe(Date.parse(FIRST) / 1000);
  // Stripe's shortest page is half an hour
  expect((await opened("2027-04-05T21:50:00Z")).expiresAt).toBe(
    Date.parse("2027-04-05T22:21:00Z") / 1000
  );
  expect(await opened("2027-04-01T18:00:00Z")).not.toHaveProperty("expiresAt");
});

it("opens no page when the class could not be read, so nobody pays without being told", async () => {
  m.firstClass = async () => {
    throw new Error("down");
  };
  await expect(opened(FIRST)).rejects.toThrow("down");
  expect(m.open).not.toHaveBeenCalled();
});
