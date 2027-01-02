// Two payment tabs, one subscription (reliability B3): Stripe is a small fake that keeps its checkouts.
// Invented customers and ids.
import { beforeEach, describe, expect, it, vi } from "vitest";

type Row = {
  id: string;
  status: string;
  mode: string;
  customer: string;
  metadata: Record<string, string>;
  expires_at: number;
  client_secret: string;
  line_items: { data: { price: { id: string } }[] };
};
const t = vi.hoisted(() => ({ rows: [] as Row[], down: false }));
vi.mock("@/lib/integrations/stripe/client", () => ({
  getCheckoutPrice: async (spec: { lookupKey: string }) => ({ id: `price_${spec.lookupKey}` }),
  stripe: {
    checkout: {
      sessions: {
        list: async (q: { customer: string; status: string }) => {
          if (t.down) throw new Error("stripe is down");
          return {
            data: t.rows.filter((r) => r.customer === q.customer && r.status === q.status),
          };
        },
        expire: async (id: string) => {
          const row = t.rows.find((r) => r.id === id)!;
          if (row.status !== "open") throw new Error("only an open checkout can be expired");
          row.status = "expired";
        },
      },
    },
  },
}));

import { findStripePrice } from "@/lib/integrations/stripe/prices";
import { closeOpenRenewals, openCheckout } from "./one-checkout";

const month = findStripePrice("pro", "month")!;
const year = findStripePrice("pro", "year")!;
const row = (id: string, over: Partial<Row> = {}): Row => ({
  id,
  status: "open",
  mode: "subscription",
  customer: "cus_1",
  metadata: { userId: "user_1", planId: "pro", term: "month" },
  expires_at: Date.now() / 1000 + 20 * 3600,
  client_secret: `secret_${id}`,
  line_items: { data: [{ price: { id: `price_${month.lookupKey}` } }] },
  ...over,
});
const statusOf = (id: string) => t.rows.find((r) => r.id === id)?.status;
const ask = (over: object = {}) =>
  openCheckout({ customerId: "cus_1", userId: "user_1", spec: month, ...over });

beforeEach(() => {
  t.rows = [];
  t.down = false;
  vi.spyOn(console, "error").mockImplementation(() => undefined);
});

describe("a renewing plan opened in two tabs", () => {
  it("the second tab gets the first one's checkout, each list of ways its own", async () => {
    t.rows = [
      row("card"),
      row("tap", { metadata: { userId: "user_1", planId: "pro", term: "month", way: "tap" } }),
    ];
    expect((await ask())?.id).toBe("card");
    expect((await ask({ tap: true }))?.id).toBe("tap");
    expect(statusOf("card")).toBe("open");
    expect(statusOf("tap")).toBe("open");
  });

  it("two devices opening the same hours get one checkout; paid, the next press opens a new one", async () => {
    const ten = findStripePrice("private-10")!;
    const hours = (id: string, over: Partial<Row> = {}) =>
      row(id, {
        mode: "payment",
        metadata: { userId: "user_1", planId: "private-10", term: ten.term as string },
        line_items: { data: [{ price: { id: `price_${ten.lookupKey}` } }] },
        ...over,
      });
    t.rows = [hours("phone"), row("pro")];
    expect((await ask({ spec: ten }))?.id).toBe("phone");
    // nobody else's hours, and a Pro checkout is left alone
    expect(await ask({ spec: ten, userId: "user_2" })).toBeNull();
    expect(statusOf("pro")).toBe("open");
    t.rows[0].status = "complete";
    expect(await ask({ spec: ten })).toBeNull();
    // the other package closes the one not paid
    t.rows = [hours("phone")];
    expect(await ask({ spec: findStripePrice("private-20")! })).toBeNull();
    expect(statusOf("phone")).toBe("expired");
  });

  it("another term closes the one before it, so only one can be paid", async () => {
    t.rows = [row("month")];
    expect(await ask({ spec: year })).toBeNull();
    expect(statusOf("month")).toBe("expired");
  });

  it("never hands over one with other free days, an old price or no time left", async () => {
    const meta = { userId: "user_1", planId: "pro", term: "month" };
    t.rows = [
      row("trial", { metadata: { ...meta, trial: "7" } }),
      row("old-price", { line_items: { data: [{ price: { id: "price_before" } }] } }),
      row("ending", { expires_at: Date.now() / 1000 + 60 }),
    ];
    expect(await ask()).toBeNull();
    expect(t.rows.map((r) => r.status)).toEqual(["expired", "expired", "expired"]);
  });

  it("a payment page on screen closes nothing while it looks for its one-tap checkout", async () => {
    t.rows = [row("ending", { expires_at: Date.now() / 1000 + 60 })];
    expect(await ask({ tap: true })).toBeNull();
    expect(statusOf("ending")).toBe("open");
  });

  it("once one is paid, the tab left behind cannot be", async () => {
    t.rows = [row("paid", { status: "complete" }), row("left"), row("left-tap")];
    await closeOpenRenewals("cus_1", "user_1");
    expect(statusOf("left")).toBe("expired");
    expect(statusOf("left-tap")).toBe("expired");
    expect(statusOf("paid")).toBe("complete");
  });

  it("leaves one-time payments, a school's plan and other people alone", async () => {
    t.rows = [
      row("hours", { mode: "payment", metadata: { userId: "user_1", planId: "private-10" } }),
      row("school", { metadata: { schoolId: "s1" } }),
      row("someone", { customer: "cus_2" }),
    ];
    await closeOpenRenewals("cus_1", "user_1");
    await ask();
    expect(t.rows.map((r) => r.status)).toEqual(["open", "open", "open"]);
  });

  it("a parent paying for two children never gets one child's checkout for the other", async () => {
    t.rows = [
      row("sister", { metadata: { userId: "user_2", planId: "pro", term: "month" } }),
      row("brother"),
    ];
    expect((await ask())?.id).toBe("brother");
    expect((await ask({ userId: "user_2" }))?.id).toBe("sister");
    expect(await ask({ userId: "user_3" })).toBeNull();
    await closeOpenRenewals("cus_1", "user_1");
    expect(statusOf("brother")).toBe("expired");
    expect(statusOf("sister")).toBe("open");
  });

  it("Stripe not answering never stops a sale", async () => {
    t.down = true;
    expect(await ask()).toBeNull();
    await expect(closeOpenRenewals("cus_1", "user_1")).resolves.toBeUndefined();
  });
});
