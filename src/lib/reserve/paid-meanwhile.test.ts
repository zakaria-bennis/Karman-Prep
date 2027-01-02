// A seat keeps the checkout that paid for it, when the deposit is paid while the same student's payForSeat call is still waiting on Stripe.
import { beforeEach, expect, it, vi } from "vitest";
const h = vi.hoisted(() => ({
  db: null as unknown,
  tables: {} as Record<string, Record<string, unknown>[]>,
  onCreate: async () => {},
  grant: vi.fn(async (_: unknown) => ({})),
  expire: vi.fn(async (_: string) => ({})),
}));
vi.mock("server-only", () => ({}));
vi.mock("@sentry/nextjs", () => ({ captureMessage: vi.fn(), captureException: vi.fn() }));
vi.mock("@/lib/integrations/stripe/client", () => ({
  createReservationCheckoutSession: async () => {
    await h.onCreate();
    return { id: "cs_test_unpaid_C", client_secret: "x" };
  },
  stripe: {
    checkout: {
      sessions: {
        retrieve: async (id: string) => ({ id, status: "open", payment_status: "unpaid" }),
        expire: h.expire,
      },
    },
  },
}));
vi.mock("@/lib/plans/resolve", () => ({ recordPurchaseGrant: h.grant }));
vi.mock("@/lib/checkout/private-hours", () => ({ hoursToUse: async () => null }));
vi.mock("@/lib/checkout/cohort-now", () => ({
  boughtCohort: async () => false,
  programEnded: () => false,
}));
vi.mock("@/lib/checkout/package-rules", () => ({
  alertCohortOverPrivate: async () => {},
  endPlansForSeat: async () => {},
  endKeptPlans: async () => [],
}));
vi.mock("@/lib/supabase/server", () => ({ createAdminClient: () => h.db }));
vi.mock("@/lib/school/db", () => ({ untypedAdmin: () => h.db }));
vi.mock("@/lib/auth/ensure-user", () => ({ ensureUserRow: async () => "kid" }));
vi.mock("@/lib/reserve/notify", () => ({
  appUrl: () => "https://k.test",
  describe: () => [],
  later: async (w: () => Promise<void>) => w(),
  referenceOf: (i: string) => i,
  tellFounder: async () => {},
  tellParents: async () => {},
  welcomeFamily: async () => {},
}));
import { fakeDb } from "@/lib/parent/fake-db.testkit";
import { checkoutReservation, settleReservation } from "@/lib/reserve/service";
import { openPrograms } from "@/lib/reserve/programs";
const ID = "11111111-1111-4111-8111-111111111111";
const program = openPrograms(new Date())[0].id;
const B = {
  id: "cs_test_deposit_B",
  metadata: { reservationId: ID, term: "installments" },
  customer: "cus_1",
};
beforeEach(async () => {
  h.tables = {
    users: [{ id: "kid", clerk_id: "c-kid", role: "student" }],
    seat_reservations: [
      {
        id: ID,
        status: "started",
        filled_by: "student",
        parent_name: "P",
        parent_email: "p@example.com",
        parent_phone: null,
        student_first_name: "S",
        program_id: program,
        payment_option: "installments",
        claim_token: "22222222-2222-4222-8222-222222222222",
        parent_token: "33333333-3333-4333-8333-333333333333",
        parent_clerk_ids: [],
        clerk_user_id: null,
        stripe_customer_id: "cus_1",
        stripe_checkout_session_id: "cs_test_deposit_B",
        details: { buyer: "c-kid" },
      },
    ],
    parent_invites: [],
    parent_student_links: [],
  };
  h.db = fakeDb(h.tables, () => new Date()).db;
  h.onCreate = async () => {
    expect(await settleReservation(B)).toBe("paid");
  };
  await checkoutReservation(
    { reservationId: ID, programId: program, payment: "full" },
    { clerkId: "c-kid" }
  );
});
it("Stripe's message about the paid deposit still schedules its installments", async () => {
  // Stripe's own message about B arrives: the webhook schedules only on "paid" or "already"
  expect(await settleReservation(B)).toBe("already");
  expect(h.tables.seat_reservations[0].stripe_checkout_session_id).toBe("cs_test_deposit_B");
  expect(h.expire).toHaveBeenCalledWith("cs_test_unpaid_C");
});
