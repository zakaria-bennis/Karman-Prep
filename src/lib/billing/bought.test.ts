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
  next: vi.fn(async (..._: unknown[]) => null as null | Record<string, string>),
  send: vi.fn(async (..._: unknown[]) => true),
}));
vi.mock("server-only", () => ({}));
vi.mock("@/lib/school/db", async () => {
  const { memorySupabase: db } = await import("@/test/memory-supabase");
  return { untypedAdmin: () => db(t.tables).client };
});
vi.mock("@/lib/private-orders/wait", () => ({ nextStep: t.next }));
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

it("sends Private hours with no tutor yet to the call", async () => {
  t.next.mockResolvedValueOnce({
    next: "Next, pick a time for your call.",
    button: "Pick a time",
    path: "/call?paid=1",
  });
  await tellBought(session(), "private-10", "c_maya");
  expect(sent()[0].text).toContain("Next, pick a time for your call.");
  expect(sent()[0].text).toContain("https://k.test/call?paid=1");
  expect(t.next).toHaveBeenCalledWith(
    expect.objectContaining({ own: false, buyer: expect.objectContaining({ id: "u_dana" }) })
  );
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
  expect(t.next).not.toHaveBeenCalled();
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
  // kept for the time before a move: not this session's
  kept("u_t", "2026-12-30T10:00:00Z");
  expect(await ask()).toBeNull();
});
