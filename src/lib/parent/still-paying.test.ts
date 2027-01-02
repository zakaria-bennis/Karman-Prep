// A parent who pays for a student they are no longer connected to still finds the plan (2027-01-01: the card went on
// being charged and no screen showed it), and nobody finds a plan they don't pay for.
import { expect, it, vi } from "vitest";
import { PRO_TERMS, formatPrice } from "@/lib/marketing/offer";
import type { UntypedAdmin } from "@/lib/school/db";

vi.mock("server-only", () => ({}));
vi.mock("@/lib/school/db", () => ({ untypedAdmin: vi.fn() }));
const search = vi.hoisted(() => vi.fn());
const stripeSub = vi.hoisted(() => ({ metadata: {} as Record<string, string> }));
vi.mock("@/lib/integrations/stripe/client", () => ({
  stripe: {
    customers: { search },
    subscriptions: { retrieve: async () => stripeSub },
    invoices: { createPreview: async () => ({ amount_due: 15000 }) },
  },
}));
import { customersOf, nextPaymentOf, stillPaying } from "./still-paying";

const plan = (id: string, user_id: string, stripe_customer_id: string, more = {}) => ({
  ...{ id, user_id, stripe_customer_id, plan_id: "pro", status: "active" },
  ...{ current_period_end: "2027-04-01T00:00:00Z", cancel_at: null, cancel_at_period_end: false },
  ...more,
});
const ROWS: Record<string, Record<string, unknown>[]> = {
  subscriptions: [
    plan("gone", "kid1", "cus_me"),
    plan("linked", "kid2", "cus_me"),
    plan("ending", "kid3", "cus_me", { cancel_at_period_end: true }),
    plan("over", "kid4", "cus_me", { status: "canceled" }),
    plan("other", "kid1", "cus_other"),
    plan("mine", "me", "cus_me"),
  ],
  users: [{ clerk_id: "kid1", first_name: "Milo" }],
};
const db = (error: unknown = null) =>
  ({
    from: (table: string) => {
      let rows = ROWS[table];
      const q = {
        select: () => q,
        in: (col: string, of: string[]) => {
          rows = rows.filter((r) => of.includes(r[col] as string));
          return q;
        },
        then: (done: (v: unknown) => unknown) => done({ data: error ? null : rows, error }),
      };
      return q;
    },
  }) as unknown as UntypedAdmin;
const me = { clerkId: "me", email: "me@karman.local" };

it("lists the running plans they pay for, of students not connected to them", async () => {
  const list = await stillPaying(me, ["kid2"], db(), async () => ["cus_me"]);
  expect(list.map((p) => [p.id, p.studentFirstName, p.ends])).toEqual([
    ["gone", "Milo", false],
    ["ending", null, true],
  ]);
});

it("is empty for an account Stripe has never charged", async () => {
  expect(await stillPaying(me, [], db(), async () => [])).toEqual([]);
});

it("never reads a failure as nothing to pay", async () => {
  await expect(
    stillPaying(me, [], db(new Error("down")), async () => ["cus_me"])
  ).rejects.toThrow();
});

it("takes only customers that are theirs, whatever the search gives back", async () => {
  const data = [
    { id: "cus_account", email: null, metadata: { userId: "me" } },
    { id: "cus_email", email: "Me@karman.local", metadata: {} },
    { id: "cus_stranger", email: "someone@karman.local", metadata: {} },
    { id: "cus_nobody", email: null, metadata: {} },
  ];
  search.mockResolvedValue({ data });
  expect(await customersOf(me)).toEqual(["cus_account", "cus_email"]);
  expect(await customersOf({ clerkId: "me", email: null })).toEqual(["cus_account"]);
});

it("says the next payment with its amount, also for 12 months still in their free days", async () => {
  const sub = { stripe_subscription_id: "sub_1", current_period_end: "2027-01-04T00:00:00Z" };
  const was = ROWS.subscriptions;
  ROWS.subscriptions = [
    plan("three", "kid1", "cus_me", { ...sub, billing_term: "quarter" }),
    plan("year", "kid1", "cus_me", {
      ...sub,
      billing_term: "year",
      cancel_at: "2028-01-04T00:00:00Z",
    }),
    plan("canceled", "kid1", "cus_me", {
      ...sub,
      billing_term: "year",
      cancel_at: sub.current_period_end,
    }),
  ];
  const next = async (_: string, price: number) => `$${price}`;
  const list = await stillPaying(me, [], db(), async () => ["cus_me"], next);
  ROWS.subscriptions = was;
  const price = (term: string) => `$${PRO_TERMS.find((t) => t.term === term)!.price}`;
  expect(list.map((p) => [p.id, p.ends, p.amount, p.at])).toEqual([
    ["three", false, price("quarter"), sub.current_period_end],
    ["year", false, price("year"), sub.current_period_end],
    ["canceled", true, null, sub.current_period_end],
  ]);
});

it("a paid 12-month plan ends on the day a Cohort seat opens", async () => {
  const was = ROWS.subscriptions;
  const end = "2028-01-02T00:00:00Z";
  const dates = { current_period_end: end, cancel_at: end, billing_term: "year" };
  ROWS.subscriptions = [plan("year", "kid1", "cus_me", dates)];
  const seat = async () => "2027-02-15T06:00:00Z";
  const [p] = await stillPaying(me, [], db(), async () => ["cus_me"], undefined, seat);
  ROWS.subscriptions = was;
  expect([p.ends, p.at, p.amount]).toEqual([true, "2027-02-15T06:00:00Z", null]);
});

it("names the price of the new length when a change waits for the next payment", async () => {
  stripeSub.metadata = { term: "quarter", next_term: "month" };
  expect(await nextPaymentOf("sub_1", 199)).toBe(formatPrice(PRO_TERMS[0].price));
  stripeSub.metadata = { term: "quarter" };
  expect(await nextPaymentOf("sub_1", 199)).toBe("$150");
});

it("names the day a waiting Cohort seat ends the plan beside the payment before it", async () => {
  const plan = {
    ...{ id: "s1", user_id: "kid", plan_id: "pro", status: "trialing", billing_term: "year" },
    ...{ stripe_subscription_id: "sub_1", current_period_end: "2027-01-04T00:00:00Z" },
    ...{ cancel_at: "2027-02-15T00:00:00Z", cancel_at_period_end: false },
  };
  const rows: Record<string, unknown[]> = {
    subscriptions: [plan],
    users: [{ clerk_id: "kid", first_name: "Layla" }],
  };
  const client = {
    from: (table: string) => {
      const q: Record<string, unknown> = {
        then: (done: (r: unknown) => unknown) => done({ data: rows[table], error: null }),
      };
      for (const step of ["select", "in"]) q[step] = () => q;
      return q;
    },
  };
  const next = async () => "$45.91";
  expect(await stillPaying(me, [], client as never, async () => ["cus_1"], next)).toMatchObject([
    { at: "2027-01-04T00:00:00Z", ends: false, until: "2027-02-15T00:00:00Z", amount: "$45.91" },
  ]);
});
