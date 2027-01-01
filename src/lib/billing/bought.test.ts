// The email after a purchase (bought.ts), a payer's copies about Pro (pro-payer.ts), and who canceled a session
// (bookings/canceled-by.ts).
import type Stripe from "stripe";
import { beforeEach, expect, it, vi } from "vitest";
import { memorySupabase } from "@/test/memory-supabase";
import { drawMail, type Mail } from "@/lib/mail/mail";

const t = vi.hoisted(() => ({
  tables: {} as Record<string, Record<string, unknown>[]>,
  tutor: null as null | { tutorUuid: string },
  payer: null as null | { email: string; manageUrl: string },
  send: vi.fn(async (..._: unknown[]) => true),
}));
vi.mock("server-only", () => ({}));
vi.mock("@/lib/school/db", async () => {
  const { memorySupabase: db } = await import("@/test/memory-supabase");
  return { untypedAdmin: () => db(t.tables).client };
});
vi.mock("@/lib/supabase/server", async () => {
  const { memorySupabase: db } = await import("@/test/memory-supabase");
  return { createAdminClient: () => db(t.tables).client };
});
vi.mock("@/lib/chat/extras", () => ({ tutorOf: async () => t.tutor }));
vi.mock("@/lib/checkout/parent-pay", () => ({ parentPayer: async () => t.payer }));
vi.mock("@/lib/reserve/notify", () => ({ appUrl: () => "https://k.test" }));
vi.mock("@/lib/mail/send", () => ({ sendMail: t.send }));
vi.mock("@/lib/integrations/resend/email-queue", () => ({ enqueueFailedEmail: vi.fn() }));

import { whoCanceled } from "@/lib/bookings/canceled-by";
import { tellBought, tellHoursBought } from "./bought";
import { tellPayerClaim, tellPayerStarted } from "./pro-payer";

const sent = () =>
  t.send.mock.calls.map(([to, mail]) => ({ to, text: drawMail(mail as Mail).text }));
const session = (more: Record<string, unknown> = {}) =>
  ({
    id: "cs_1",
    amount_total: 149_500,
    customer_details: { email: "dana@example.com" },
    metadata: { buyerId: "c_dana" },
    ...more,
  }) as unknown as Stripe.Checkout.Session;

beforeEach(() => {
  vi.clearAllMocks();
  t.tutor = null;
  t.payer = null;
  t.tables = {
    users: [
      { id: "u_maya", clerk_id: "c_maya", email: "maya@example.com", first_name: "Maya" },
      { id: "u_dana", clerk_id: "c_dana", email: "dana@example.com", first_name: "Dana" },
    ],
    subscriptions: [
      {
        user_id: "c_maya",
        plan_id: "pro",
        stripe_subscription_id: "sub_1",
        stripe_customer_id: "cus_1",
        created_at: "2026-12-01",
      },
    ],
    mail_log: [],
  };
});

it("tells a parent what they bought, for whom and what comes next, once a payment", async () => {
  await tellBought(session(), "private-10", "c_maya");
  await tellBought(session(), "private-10", "c_maya");
  expect(sent()).toHaveLength(1);
  const [{ to, text }] = sent();
  expect(to).toBe("dana@example.com");
  for (const part of [
    "Private 10",
    "Maya",
    "$1,495",
    "Next, we choose Maya's tutor.",
    "https://k.test/dashboard/parent?child=u_maya&page=schedule",
  ])
    expect(text).toContain(part);
});

it("tells a student who paid alone in their own words, with the payments to come", async () => {
  const own = {
    amount_total: 9500,
    customer_details: { email: "Maya@example.com" },
    metadata: { term: "installments" },
  };
  await tellBought(session(own), "cohort", "c_maya");
  const [{ to, text }] = sent();
  expect(to).toBe("Maya@example.com");
  expect(text).toContain("$95 today, then 3 payments of $300");
  expect(text).toContain("Next, take the placement exam");
});

it("sends hours to Schedule when there is a tutor already", async () => {
  t.tutor = { tutorUuid: "u_t" };
  await tellHoursBought({
    ref: "pi_1",
    clerkId: "c_maya",
    payerEmail: null,
    hours: 1,
    cents: 15_000,
  });
  expect(sent()[0].text).toContain("1 Private hour");
  expect(sent()[0].text).toContain("pick the times in Schedule");
});

it("writes to the parent who pays for Pro, and to nobody when the student does", async () => {
  await tellPayerStarted("c_maya", "sub_1");
  expect(t.send).not.toHaveBeenCalled();
  t.payer = { email: "dana@example.com", manageUrl: "https://k.test/pay" };
  await tellPayerStarted("c_maya", "sub_1");
  await tellPayerClaim("c_maya", "claim_1", { reason: "Too early." });
  expect(sent().map((s) => s.to)).toEqual(["dana@example.com", "dana@example.com"]);
  expect(sent()[1].text).toContain("Too early.");
  expect(sent()[1].text).toContain("Karman support");
});

it("knows who canceled from what the site kept, else from the calendar, else says nothing", async () => {
  const booking = {
    id: "b1",
    scheduled_start: "2026-12-31T10:00:00+00:00",
    student_id: "u_maya",
    tutor_id: "u_t",
  };
  const people = {
    student: "maya@example.com",
    tutor: "elena@example.com",
    parents: ["dana@example.com"],
  };
  const ask = (by?: string) =>
    whoCanceled(memorySupabase(t.tables).client as never, booking, { by, ...people });
  t.tables.booking_cancellation_intents = [];
  t.tables.parent_student_links = [{ parent_user_id: "u_dana", student_user_id: "u_maya" }];
  expect(await ask()).toBeNull();
  expect(await ask("elena@example.com")).toBe("tutor");
  expect(await ask("dana@example.com")).toBe("parent");
  const kept = (actor_id: string, scheduled_start = "2026-12-31T10:00:00Z") => {
    t.tables.booking_cancellation_intents = [{ booking_id: "b1", actor_id, scheduled_start }];
  };
  kept("u_t");
  expect(await ask("dana@example.com")).toBe("tutor");
  kept("u_dana");
  expect(await ask()).toBe("parent");
  // an admin: not the tutor, though the calendar names them
  kept("u_admin");
  expect(await ask("elena@example.com")).toBeNull();
  // kept for the time before a move: not this session's
  kept("u_t", "2026-12-30T10:00:00Z");
  expect(await ask()).toBeNull();
});

it("says what comes back if they cancel, only when it was sold on that rule", async () => {
  const told = async (planId: string, metadata: Record<string, string>, id: string) => {
    t.send.mockClear();
    await tellBought(session({ id, metadata }), planId, "c_maya");
    return sent()[0].text.replace(/\s+/g, " ");
  };
  const rule = { buyerId: "c_dana", cancelKeeps: "95" };
  expect(await told("private-10", { buyerId: "c_dana" }, "cs_old")).not.toMatch(/cancel/i);
  expect(await told("private-10", rule, "cs_new")).toContain(
    "If you cancel before the first session, you get everything back except $95. To cancel, write to billing@karmanprep.com."
  );
  const seat = (id: string, full: boolean) => ({
    checkout_session_id: id,
    program_id: "cohort-may-2027",
    cohort_id: null,
    start_day: "2027-03-01",
    opens_at: null,
    paid_at: "2027-01-02T18:00:00Z",
    paid_in_full_at: full ? "2027-01-02T18:00:00Z" : null,
    full_month_before: true,
  });
  t.tables.cohort_deposits = [seat("cs_full", true), seat("cs_dep", false), seat("cs_late", true)];
  vi.useFakeTimers({ toFake: ["Date"], now: new Date("2027-01-02T18:00:00Z") });
  expect(await told("cohort", rule, "cs_full")).toContain("Free to cancel before February 1,");
  expect(await told("cohort", { ...rule, term: "installments" }, "cs_dep")).toContain(
    "Free to cancel before February 15,"
  );
  vi.setSystemTime(new Date("2027-02-20T18:00:00Z"));
  const late = await told("cohort", rule, "cs_late");
  vi.useRealTimers();
  expect(late).toContain("Pro opens right away with this seat.");
  expect(late).not.toContain("Free to cancel");
});
