// Whose money a connected student's plan is: the parent who paid sees payments and opens Stripe, and
// no other connected parent does, for a subscription and for a Cohort seat alike.
import { FIRST_COHORT } from "@/lib/marketing/offer";
import { describe, expect, it, vi } from "vitest";

vi.mock("server-only", () => ({}));
const ends = vi.hoisted(() => ({ seat: vi.fn(async (): Promise<string | null> => null) }));
vi.mock("@/lib/checkout/pro-until-cohort", () => ({ seatEndsYear: ends.seat }));
const mayCreate = { value: false };
vi.mock("@/lib/billing-portal/stripe", () => ({
  isPayer: vi.fn(),
  isPlaceholderCustomer: (id: string | null) => !id || id.startsWith("cus_dev"),
  mayCreateTestCustomer: () => mayCreate.value,
}));

import type { UntypedAdmin } from "@/lib/school/db";
import { seatEndOf, billingSource, paymentName } from "./billing";

type Rows = Record<string, unknown>[];
/** `failing` could not be read. A database that answers each table with the rows given, whatever is asked of it. */
function db(
  tables: { subscriptions?: Rows; seat_reservations?: Rows },
  failing?: keyof typeof tables
) {
  const chain = (rows: Rows, error: Error | null) => {
    const q: Record<string, unknown> = {
      then: (done: (r: { data: Rows | null; error: Error | null }) => unknown) =>
        done({ data: error ? null : rows, error }),
    };
    for (const step of ["select", "eq", "in", "order", "limit"]) q[step] = () => q;
    return q;
  };
  const client = {
    from: (table: "subscriptions" | "seat_reservations") =>
      chain(tables[table] ?? [], table === failing ? new Error("down") : null),
  };
  return { client: client as unknown as UntypedAdmin };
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
      renewing: true,
      paid: ["cus_live"],
      toCome: null,
      seatId: null,
      endsAt: null,
      once: false,
      firstAt: null,
      classWords: null,
      paysSeat: false,
      proCustomer: "cus_live",
    });
  });

  it("asks Stripe who paid for a subscription", async () => {
    const { client } = db({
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
      renewing: true,
      paid: ["cus_1"],
      toCome: null,
      seatId: null,
      endsAt: null,
      once: false,
      firstAt: null,
      classWords: null,
      paysSeat: false,
      proCustomer: "cus_1",
    });
    expect(payerOf).toHaveBeenCalledWith("cus_1", PAT);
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
      renewing: false,
      paid: ["cus_seat"],
      toCome: null,
      seatId: null,
      endsAt: null,
      once: false,
      firstAt: null,
      classWords: null,
      paysSeat: true,
      proCustomer: null,
    });
    expect(payerOf).not.toHaveBeenCalled();
  });

  it("gives the last day of a plan that was canceled, and none while it goes on", async () => {
    const plan = { status: "active", stripe_customer_id: "cus_1" };
    const end = "2027-04-01T12:00:00Z";
    const endsAt = async (over: object) =>
      (
        await billingSource(
          db({ subscriptions: [{ ...plan, current_period_end: end, ...over }] }).client,
          "kid",
          PAT,
          async () => false
        )
      ).endsAt;
    expect(await endsAt({})).toBeNull();
    expect(await endsAt({ cancel_at_period_end: true })).toBe(end);
    expect(await endsAt({ cancel_at: "2027-02-15T06:00:00Z" })).toBe("2027-02-15T06:00:00Z");
    expect(await endsAt({ status: "canceled", cancel_at_period_end: true })).toBeNull();
  });

  it("gives the day a Cohort seat ends a 12-month plan, unless the family canceled it for an earlier one", async () => {
    const seat = "2027-02-15T06:00:00Z";
    ends.seat.mockResolvedValue(seat);
    const year = { billing_term: "year", created_at: "2027-01-02T04:00:00Z" };
    expect(await seatEndOf("kid", { ...year, cancel_at: "2028-01-02T04:00:00Z" })).toBe(seat);
    expect(await seatEndOf("kid", { ...year, cancel_at: null })).toBe(seat);
    expect(await seatEndOf("kid", { ...year, cancel_at: "2027-01-05T04:00:00Z" })).toBeNull();
    expect(await seatEndOf("kid", { ...year, billing_term: "month" })).toBeNull();
    const plan = { ...year, status: "active", stripe_customer_id: "cus_1" };
    const row = { ...plan, cancel_at: "2028-01-02T04:00:00Z" };
    const read = await billingSource(
      db({ subscriptions: [row] }).client,
      "kid",
      PAT,
      async () => true
    );
    expect([read.endsAt, read.once]).toEqual([seat, true]);
    const free = { ...row, status: "trialing", current_period_end: "2027-01-05T04:00:00Z" };
    const first = async (r: Record<string, unknown>) =>
      (await billingSource(db({ subscriptions: [r] }).client, "kid", PAT, async () => true))
        .firstAt;
    expect(await first(free)).toBe("2027-01-05T04:00:00Z");
    expect(await first(row)).toBeNull();
    ends.seat.mockResolvedValue(null);
    expect(await first({ ...free, cancel_at: free.current_period_end })).toBeNull();
  });

  it("names the seat with payments to come to its payer only: its card is not the Pro plan's", async () => {
    const seat = {
      ...{ id: "seat_1", status: "placed", payment_option: "installments" },
      ...{ stripe_customer_id: "cus_seat", details: { buyer: "pat" } },
    };
    const { client } = db({
      subscriptions: [{ status: "active", stripe_customer_id: "cus_pro" }],
      seat_reservations: [seat],
    });
    const of = async (who: typeof PAT) =>
      (await billingSource(client, "kid", who, async () => true)).seatId;
    expect(await of(PAT)).toBe("seat_1");
    expect(await of(SAM)).toBeNull();
  });

  it("does not make a second connected parent the payer of a seat", async () => {
    const { client } = db({
      seat_reservations: [{ stripe_customer_id: "cus_seat", details: { buyer: "pat" } }],
    });
    expect((await billingSource(client, "kid", SAM, vi.fn())).payer).toBe(false);
  });

  it("opens the Cohort seat bought after a Pro plan that ended, and keeps both payments", async () => {
    const pro = (status: string) => [{ status, stripe_customer_id: "cus_pro" }];
    const seat = (status: string) => [
      { status, stripe_customer_id: "cus_seat", details: { buyer: "pat" } },
    ];
    const paid = async (a: string, b: string, payer = true) =>
      billingSource(
        db({ subscriptions: pro(a), seat_reservations: seat(b) }).client,
        "kid",
        PAT,
        async () => payer
      );
    expect(await paid("canceled", "placed")).toMatchObject({
      status: null,
      customerId: "cus_seat",
      paid: ["cus_seat", "cus_pro"],
      toCome: null,
      seatId: null,
      endsAt: null,
      once: false,
      firstAt: null,
      classWords: null,
    });
    // Pro still running, or its payment failing, comes first: it is what the parent must see to
    expect(await paid("past_due", "placed")).toMatchObject({
      status: "past_due",
      renewing: true,
      customerId: "cus_pro",
      paid: ["cus_pro", "cus_seat"],
      toCome: null,
      seatId: null,
      endsAt: null,
      once: false,
      firstAt: null,
      classWords: null,
    });
    // a refunded seat does not take the place of the plan before it
    expect((await paid("canceled", "cancelled")).customerId).toBe("cus_pro");
    // someone else's Pro: never its payments
    expect((await paid("canceled", "placed", false)).paid).toEqual(["cus_seat"]);
  });

  it("keeps the payments still to come in sight of the parent who pays them, and of nobody else", async () => {
    const seat = {
      status: "paid",
      stripe_customer_id: "cus_seat",
      details: { buyer: "pat" },
      payment_option: "installments",
      paid_at: new Date().toISOString(),
      program_id: null,
    };
    const toCome = async (over: object, who = PAT) =>
      (
        await billingSource(
          db({ seat_reservations: [{ ...seat, ...over }] }).client,
          "kid",
          who,
          vi.fn()
        )
      ).toCome;
    expect(await toCome({})).toMatch(/to come, on /);
    expect(await toCome({}, SAM)).toBeNull();
    expect(await toCome({ payment_option: "full" })).toBeNull();
    expect(await toCome({ status: "cancelled" })).toBeNull();
  });

  it("says which class a paid seat is for until the student is in it", async () => {
    const seat = { stripe_customer_id: "cus_seat", program_id: FIRST_COHORT.id };
    const words = async (status: string) =>
      (
        await billingSource(
          db({ seat_reservations: [{ ...seat, status, details: null }] }).client,
          "kid",
          PAT,
          vi.fn()
        )
      ).classWords;
    expect(await words("paid")).toContain(`Classes start ${FIRST_COHORT.startLabel}`);
    expect(await words("placed")).toBeNull();
  });

  it("says so when a read fails, never that there is no plan", async () => {
    for (const table of ["subscriptions", "seat_reservations"] as const)
      await expect(billingSource(db({}, table).client, "kid", PAT, vi.fn())).rejects.toThrow(
        "down"
      );
  });

  it("has no customer for a free student", async () => {
    const { client } = db({});
    expect(await billingSource(client, "kid", PAT, vi.fn())).toEqual({
      status: null,
      customerId: null,
      placeholder: false,
      payer: false,
      renewing: false,
      paid: [],
      toCome: null,
      seatId: null,
      endsAt: null,
      once: false,
      firstAt: null,
      classWords: null,
      paysSeat: false,
      proCustomer: null,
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

it("a payment for Pro is called Pro, also once hours or a seat took its place", async () => {
  expect(paymentName(null, "pro")).toBe("Pro");
  expect(paymentName("Subscription creation", "pro")).toBe("Pro");
  expect(paymentName("Karman Cohort, deposit", "cohort")).toBe("Karman Cohort, deposit");
  const { client } = db({
    subscriptions: [{ status: "canceled", stripe_customer_id: "cus_1" }],
    seat_reservations: [
      { status: "paid", stripe_customer_id: "cus_seat", details: { buyer: "pat" } },
    ],
  });
  // the seat comes first now, and the ended plan's customer is still known for what it is, to its payer only
  const mine = await billingSource(client, "kid", PAT, async () => true);
  expect(mine).toMatchObject({ customerId: "cus_seat", proCustomer: "cus_1", renewing: false });
  expect((await billingSource(client, "kid", SAM, async () => false)).proCustomer).toBeNull();
});
