import { beforeEach, expect, it, vi } from "vitest";
import { MARCH_PROGRAM, NEXT_PROGRAMS } from "@/lib/marketing/offer";
import { memorySupabase } from "@/test/memory-supabase";

const m = vi.hoisted(() => ({
  db: null as unknown,
  sessions: {} as Record<string, object>,
  schedules: [] as object[],
  invoices: [] as object[],
}));
vi.mock("@/lib/supabase/server", () => ({ createAdminClient: () => m.db }));
vi.mock("@/lib/integrations/stripe/client", () => ({
  stripe: {
    checkout: { sessions: { retrieve: async (id: string) => ({ id, ...m.sessions[id] }) } },
    subscriptionSchedules: { list: async () => ({ data: m.schedules }) },
    invoices: { list: async () => ({ data: m.invoices }) },
    invoicePayments: {
      list: async ({ invoice }: { invoice: string }) => ({
        data: [{ payment: { payment_intent: invoice.replace("in_", "pi_") } }],
      }),
    },
  },
}));

import { cohortPayments } from "./payments";

const PROGRAM = NEXT_PROGRAMS[0];
const CLASS = { id: "class-1", satDate: PROGRAM.satDate };
const grant = (ref: string, day: string) => ({
  user_id: "user_abc",
  source: "purchase",
  plan_id: MARCH_PROGRAM.planId,
  source_ref: ref,
  starts_at: `2027-${day}T15:00:00Z`,
});
const has = (...rows: object[]) =>
  (m.db = memorySupabase({ plan_grants: rows as Record<string, unknown>[] }).client);

beforeEach(() => {
  m.sessions = {};
  m.schedules = [];
  m.invoices = [];
});

it("finds the one payment of a seat reserved before the student had an account", async () => {
  has(grant("cs_1", "02-01"));
  m.sessions.cs_1 = {
    payment_intent: "pi_1",
    metadata: { reservationId: "r1", programId: PROGRAM.id },
  };
  expect(await cohortPayments("user_abc", CLASS)).toEqual(["pi_1"]);
});

it("finds the deposit and every payment after it, oldest first, and no unpaid one", async () => {
  has(grant("cs_1", "02-01"));
  m.sessions.cs_1 = {
    customer: "cus_1",
    payment_intent: "pi_deposit",
    metadata: { term: "installments", cohort_id: CLASS.id },
  };
  m.schedules = [
    { metadata: { checkout_session: "cs_other" }, subscription: "sub_other" },
    { metadata: { checkout_session: "cs_1" }, released_subscription: "sub_1" },
  ];
  m.invoices = [
    { id: "in_3", status: "open", amount_paid: 0 },
    { id: "in_2", status: "paid", amount_paid: 30000 },
    { id: "in_1", status: "paid", amount_paid: 30000 },
  ];
  expect(await cohortPayments("user_abc", CLASS)).toEqual(["pi_deposit", "pi_1", "pi_2"]);
});

it("of two Cohorts takes the one for this class, and never guesses", async () => {
  has(grant("cs_1", "02-01"), grant("cs_2", "04-01"));
  m.sessions.cs_1 = { payment_intent: "pi_1", metadata: { programId: PROGRAM.id } };
  m.sessions.cs_2 = { payment_intent: "pi_2", metadata: { programId: NEXT_PROGRAMS[1].id } };
  expect(await cohortPayments("user_abc", CLASS)).toEqual(["pi_1"]);
  m.sessions.cs_1 = { payment_intent: "pi_1", metadata: {} };
  expect(await cohortPayments("user_abc", CLASS)).toEqual([]);
});

it("finds nothing for a student who never bought one", async () => {
  has();
  expect(await cohortPayments("user_abc", CLASS)).toEqual([]);
});
