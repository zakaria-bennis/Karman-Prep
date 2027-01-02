// A family told that a payment was declined is told when it goes through, and no other family is. Invented people.
import type Stripe from "stripe";
import { beforeEach, expect, it, vi } from "vitest";
import { memorySupabase } from "@/test/memory-supabase";
import { drawMail, type Mail } from "./mail";

const t = vi.hoisted(() => ({
  db: null as unknown,
  send: vi.fn(async (_: { id: string; to: string; mail: unknown }) => true),
  payer: null as { email: string; manageUrl: string } | null,
}));
vi.mock("server-only", () => ({}));
vi.mock("@/lib/school/db", () => ({ untypedAdmin: () => t.db }));
vi.mock("@/lib/integrations/stripe/client", () => ({ stripe: {} }));
vi.mock("@/lib/checkout/parent-pay", () => ({ parentPayer: async () => t.payer }));
vi.mock("./again", () => ({ sendOnce: t.send }));

import { installmentThrough, renewalThrough } from "./payment-through";

const invoice = { id: "in_1", amount_paid: 30_000 } as Stripe.Invoice;
const plan = { userId: "clerk_1", reservationId: null };
const dana = { name: "Dana", email: "Dana@example.com", phone: null, role: "parent" };
const database = (declined: string[], on = true) => {
  t.db = memorySupabase({
    users: [{ id: "u1", clerk_id: "clerk_1", email: "maya@example.com", first_name: "Maya" }],
    subscriptions: [
      {
        ...{ user_id: "clerk_1", plan_id: "pro" },
        ...{ stripe_subscription_id: "sub_1", stripe_customer_id: "cus_1" },
      },
    ],
    mail_switches: ["parent", "student"].map((who) => ({
      ...{ mail: `${who}/payment-through`, is_on: on, changed_at: "2026-12-01T00:00:00Z" },
    })),
    mail_log: declined.map((key) => ({ key })),
  }).client;
};
const sent = () =>
  t.send.mock.calls.map(([m]) => ({ id: m.id, to: m.to, text: drawMail(m.mail as Mail).text }));

beforeEach(() => {
  t.send.mockClear();
  t.payer = null;
});

it("tells the parent whose Cohort payment was declined that it went through", async () => {
  database(["parent/card-failed:invoice:in_1:paused:dana@example.com"]);
  await installmentThrough(invoice, plan, dana);
  expect(sent()).toHaveLength(1);
  expect(sent()[0]).toMatchObject({ id: "parent/payment-through", to: "Dana@example.com" });
  expect(sent()[0].text).toContain(
    "The $300 for Maya's Cohort is paid. The plan is on, and there's nothing left to do."
  );
});

it("says nothing when nobody was told of a decline, or the switch is off", async () => {
  database(["parent/card-failed:invoice:in_0:paused:dana@example.com"]);
  await installmentThrough(invoice, plan, dana);
  await renewalThrough(invoice, "sub_1");
  database(["parent/card-failed:invoice:in_1:retry:dana@example.com"], false);
  await installmentThrough(invoice, plan, dana);
  expect(t.send).not.toHaveBeenCalled();
});

it("tells whoever pays for Pro: the student, or the parent", async () => {
  database(["student/card-failed:invoice:in_1:retry:u1"]);
  await renewalThrough(invoice, "sub_1");
  expect(sent()[0]).toMatchObject({ id: "student/payment-through", to: "maya@example.com" });
  expect(sent()[0].text).toContain("The $300 for your Pro is paid.");
  t.send.mockClear();
  t.payer = { email: "dana@example.com", manageUrl: "https://k.test/manage" };
  database(["parent/card-failed:invoice:in_1:retry:dana@example.com"]);
  await renewalThrough(invoice, "sub_1");
  expect(sent()[0]).toMatchObject({ id: "parent/payment-through", to: "dana@example.com" });
});
