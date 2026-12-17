// Whose money a connected student's plan is: the parent who paid sees payments and opens Stripe, and
// no other connected parent does, for a subscription and for a Cohort seat alike.
import { describe, expect, it, vi } from "vitest";

vi.mock("server-only", () => ({}));
const mayCreate = { value: false };
vi.mock("@/lib/billing-portal/stripe", () => ({
  isPayer: vi.fn(),
  isPlaceholderCustomer: (id: string | null) => !id || id.startsWith("cus_dev"),
  mayCreateTestCustomer: () => mayCreate.value,
}));
vi.mock("./seats", () => ({
  paidBy: (
    row: { stripe_customer_id: string | null; details: { buyer?: unknown } | null },
    id: string
  ) => !!row.stripe_customer_id && row.details?.buyer === id,
}));

import type { UntypedAdmin } from "@/lib/school/db";
import { billingSource } from "./billing";

type Rows = Record<string, unknown>[];
/** A database that answers each table with the rows given, whatever is asked of it. */
function db(tables: { subscriptions?: Rows; seat_reservations?: Rows }) {
  const asked: string[] = [];
  const chain = (rows: Rows) => {
    const q: Record<string, unknown> = {
      then: (done: (r: { data: Rows }) => unknown) => done({ data: rows }),
    };
    for (const step of ["select", "eq", "in", "order", "limit"]) q[step] = () => q;
    return q;
  };
  const client = {
    from: (table: "subscriptions" | "seat_reservations") => {
      asked.push(table);
      return chain(tables[table] ?? []);
    },
  };
  return { client: client as unknown as UntypedAdmin, asked };
}

const PAT = { clerkId: "pat", email: "pat@karman.local" };
const SAM = { clerkId: "sam", email: "sam@karman.local" };

describe("billingSource", () => {
  it("a canceled row newer than an active one: the active one's status and customer", async () => {
    const { client } = db({
      subscriptions: [
        { status: "canceled", stripe_customer_id: "cus_old" },
        { status: "active", stripe_customer_id: "cus_live" },
      ],
    });
    const payerOf = vi.fn(async () => true);
    expect(await billingSource(client, "kid", PAT, payerOf)).toEqual({
      status: "active",
      customerId: "cus_live",
      placeholder: false,
      payer: true,
    });
  });

  it("asks Stripe who paid for a subscription, and never looks for a seat", async () => {
    const { client, asked } = db({
      subscriptions: [
        { status: "active", stripe_customer_id: null },
        { status: "canceled", stripe_customer_id: "cus_1" },
      ],
    });
    const payerOf = vi.fn(async () => true);
    expect(await billingSource(client, "kid", PAT, payerOf)).toEqual({
      status: "active",
      customerId: "cus_1",
      placeholder: false,
      payer: true,
    });
    expect(payerOf).toHaveBeenCalledWith("cus_1", PAT);
    expect(asked).toEqual(["subscriptions"]);
  });

  it("gives a Cohort seat's customer to the parent who reserved it", async () => {
    const { client } = db({
      seat_reservations: [{ stripe_customer_id: "cus_seat", details: { buyer: "pat" } }],
    });
    const payerOf = vi.fn();
    expect(await billingSource(client, "kid", PAT, payerOf)).toEqual({
      status: null,
      customerId: "cus_seat",
      placeholder: false,
      payer: true,
    });
    expect(payerOf).not.toHaveBeenCalled();
  });

  it("does not make a second connected parent the payer of a seat", async () => {
    const { client } = db({
      seat_reservations: [{ stripe_customer_id: "cus_seat", details: { buyer: "pat" } }],
    });
    expect((await billingSource(client, "kid", SAM, vi.fn())).payer).toBe(false);
  });

  it("has no customer for a free student", async () => {
    const { client } = db({});
    expect(await billingSource(client, "kid", PAT, vi.fn())).toEqual({
      status: null,
      customerId: null,
      placeholder: false,
      payer: false,
    });
  });

  it("opens a development seed's stand-in customer only where test customers may be made", async () => {
    const { client } = db({
      subscriptions: [{ status: "active", stripe_customer_id: "cus_dev_1" }],
    });
    mayCreate.value = false;
    expect((await billingSource(client, "kid", PAT, vi.fn())).payer).toBe(false);
    mayCreate.value = true;
    const got = await billingSource(client, "kid", PAT, vi.fn());
    expect(got.placeholder && got.payer).toBe(true);
  });
});
