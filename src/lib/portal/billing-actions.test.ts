// Karman's own billing page: the server actions, with Stripe and the database faked. They act only
// on the signed-in student's own plan, end it at the close of its paid time (never at once), keep
// the reason, let the student keep the plan after all, and accept a card only once Stripe says the
// card set-up belongs to that student and succeeded.
import { beforeEach, describe, expect, it, vi } from "vitest";
import { PRO_PLAN } from "@/lib/marketing/offer";
import { billingView, cancelInputSchema, endsAt, planPrice } from "./billing-model";

const CLERK = "user_student";
const PERIOD_END = 1799020800; // 2027-01-04T00:00:00Z
const PERIOD_END_ISO = "2027-01-04T00:00:00.000Z";

type Rec = { table: string; op: string; values?: unknown; filters: [string, string, unknown][] };
const writes: Rec[] = [];
let rows: Record<string, unknown>[] = [];
let openCancels: { id: string }[] = [];
/** Our table refuses writes to `subscriptions` (Stripe still answers). */
const db = { failWrite: false };

/** A tiny stand-in for the Supabase query builder: reads return the rows above, writes are kept. */
function from(table: string) {
  const rec: Rec = { table, op: "select", filters: [] };
  const chain: Record<string, unknown> = {};
  const self = () => chain;
  Object.assign(chain, {
    select: self,
    order: self,
    limit: self,
    eq: (k: string, v: unknown) => (rec.filters.push(["eq", k, v]), chain),
    is: (k: string, v: unknown) => (rec.filters.push(["is", k, v]), chain),
    in: (k: string, v: unknown) => (rec.filters.push(["in", k, v]), chain),
    update: (values: unknown) => (
      (rec.op = "update"),
      (rec.values = values),
      writes.push(rec),
      chain
    ),
    insert: (values: unknown) => (
      (rec.op = "insert"),
      (rec.values = values),
      writes.push(rec),
      chain
    ),
    then: (done: (r: { data: unknown; error: unknown }) => unknown) => {
      const refused = db.failWrite && rec.op === "update" && table === "subscriptions";
      return done({
        data:
          rec.op !== "select"
            ? null
            : table === "subscriptions"
              ? rows
              : table === "plan_cancellations"
                ? openCancels
                : [],
        error: refused ? { message: "synthetic write failure" } : null,
      });
    },
  });
  return chain;
}

const row = (over: Record<string, unknown> = {}) => ({
  user_id: CLERK,
  stripe_customer_id: "cus_real",
  stripe_subscription_id: "sub_real",
  plan_id: "pro",
  billing_term: "month",
  status: "active",
  current_period_end: PERIOD_END_ISO,
  cancel_at_period_end: false,
  cancel_at: null,
  created_at: "2026-12-04T00:00:00Z",
  ...over,
});

const stripeSub = (over: Record<string, unknown> = {}) => ({
  id: "sub_real",
  status: "active",
  latest_invoice: null as unknown,
  cancel_at_period_end: false,
  cancel_at: null,
  items: { data: [{ current_period_end: PERIOD_END }] },
  default_payment_method: {
    id: "pm_1",
    card: { brand: "visa", last4: "6380", exp_month: 12, exp_year: 2031 },
  },
  ...over,
});

const stripe = {
  subscriptions: { retrieve: vi.fn(), update: vi.fn() },
  customers: { retrieve: vi.fn(), update: vi.fn() },
  invoices: { list: vi.fn(), pay: vi.fn(), retrieve: vi.fn() },
  setupIntents: { create: vi.fn(), retrieve: vi.fn() },
};
/** ok false: an admin previewing (changes refused). payer false: someone else pays (a parent). */
const who = { ok: true as boolean, error: "", payer: true, parent: false };

vi.mock("server-only", () => ({}));
vi.mock("@/lib/integrations/stripe/client", () => ({ stripe }));
vi.mock("./own-student", () => ({ portalDb: () => ({ from }) }));
vi.mock("./billing-payer", () => ({
  billingFor: vi.fn(async (_child: string | undefined, change: boolean) =>
    change && !who.ok
      ? { ok: false, error: who.error }
      : {
          ok: true,
          student: { id: "u1", clerkId: CLERK, role: "student" },
          viewer: { clerkId: who.parent ? "user_parent" : CLERK, email: null, parent: who.parent },
        }
  ),
  pays: vi.fn(async () => who.payer),
  notPayer: (viewer: { parent: boolean }) => ({
    ok: false,
    error: viewer.parent
      ? "Only the person who pays for this plan can change it."
      : "Your parent pays for this plan. Ask them to change it.",
  }),
}));

const { actionBillingDetails, actionCancelPlan, actionKeepPlan, actionCardSaved, actionCardSetup } =
  await import("./billing-actions");

beforeEach(() => {
  vi.clearAllMocks();
  writes.length = 0;
  rows = [row()];
  openCancels = [{ id: "c1" }];
  who.ok = true;
  who.payer = true;
  who.parent = false;
  db.failWrite = false;
  stripe.subscriptions.retrieve.mockResolvedValue(stripeSub());
  stripe.subscriptions.update.mockImplementation(async (_id: string, p: Record<string, unknown>) =>
    stripeSub({
      cancel_at_period_end: p.cancel_at_period_end === true,
    })
  );
  stripe.invoices.list.mockResolvedValue({
    data: [
      {
        id: "in_1",
        amount_paid: 3900,
        created: 1796342400,
        status_transitions: { paid_at: 1796342400 },
        hosted_invoice_url: "https://invoice.stripe.com/i/1",
      },
      { id: "in_0", amount_paid: 0, created: 1796342000, status_transitions: {} },
    ],
  });
});

describe("the rules", () => {
  it("reads the last day from Stripe's set time first, then the flag", () => {
    const base = { status: "active", current_period_end: PERIOD_END_ISO, cancel_at: null };
    expect(endsAt({ ...base, cancel_at_period_end: false })).toBeNull();
    expect(endsAt({ ...base, cancel_at_period_end: true })).toBe(PERIOD_END_ISO);
    expect(
      endsAt({ ...base, cancel_at_period_end: false, cancel_at: "2027-01-02T00:00:00Z" })
    ).toBe("2027-01-02T00:00:00Z");
  });

  it("takes prices from offer.ts", () => {
    expect(planPrice("pro", "month")).toBe(`$${PRO_PLAN.monthly} a month`);
    expect(planPrice("pro", "quarter")).toBe(`$${PRO_PLAN.threeMonths} every 3 months`);
    expect(planPrice("pro", "year")).toBe(`$${PRO_PLAN.year} for 12 months`);
    // Practice is not sold, so it has no price
    expect(planPrice("practice", "month")).toBeNull();
  });

  it("shows renews while it renews, and ends once it is set to end", () => {
    const side = { card: null, receipts: [] };
    expect(billingView(row(), side)).toMatchObject({ renewsOn: PERIOD_END_ISO, endsOn: null });
    expect(billingView(row({ cancel_at_period_end: true }), side)).toMatchObject({
      renewsOn: null,
      endsOn: PERIOD_END_ISO,
    });
  });

  it("needs a reason from the list, and keeps a note to 500 letters", () => {
    expect(cancelInputSchema.safeParse({ reason: "too_expensive" }).success).toBe(true);
    expect(cancelInputSchema.safeParse({ reason: "bored" }).success).toBe(false);
    expect(cancelInputSchema.safeParse({}).success).toBe(false);
    expect(cancelInputSchema.safeParse({ reason: "other", note: "x".repeat(501) }).success).toBe(
      false
    );
    expect(cancelInputSchema.parse({ reason: "other", note: "   " }).note).toBeUndefined();
    expect(cancelInputSchema.safeParse({ reason: "other", extra: 1 }).success).toBe(false);
  });
});

describe("reading billing", () => {
  it("shows the plan, price, next payment, card and paid receipts", async () => {
    const r = await actionBillingDetails({});
    expect(r).toEqual({
      ok: true,
      view: {
        planId: "pro",
        term: "month",
        price: `$${PRO_PLAN.monthly} a month`,
        status: "active",
        renewsOn: PERIOD_END_ISO,
        endsOn: null,
        paidThrough: null,
        card: { brand: "visa", last4: "6380", expMonth: 12, expYear: 2031 },
        receipts: [
          {
            id: "in_1",
            at: new Date(1796342400 * 1000).toISOString(),
            cents: 3900,
            url: "https://invoice.stripe.com/i/1",
          },
        ],
        trouble: false,
        payer: true,
        dueCents: null,
        dueInvoice: null,
      },
    });
  });

  it("shows no card for a plan paid from a bank account, even when the customer keeps a card", async () => {
    stripe.subscriptions.retrieve.mockResolvedValue(
      stripeSub({ default_payment_method: { id: "pm_bank", type: "us_bank_account" } })
    );
    const r = await actionBillingDetails({});
    expect(r.ok && r.view?.card).toBeNull();
    expect(stripe.customers.retrieve).not.toHaveBeenCalled();
  });

  it("takes the plan's end from Stripe, not from a table that lags behind", async () => {
    // set to end on Stripe's own page; the webhook never reached our table
    stripe.subscriptions.retrieve.mockResolvedValue(stripeSub({ cancel_at_period_end: true }));
    const r = await actionBillingDetails({});
    expect(r.ok && r.view).toMatchObject({ renewsOn: null, endsOn: PERIOD_END_ISO });
  });

  it("falls back to the table only when Stripe can't be reached", async () => {
    rows = [row({ cancel_at_period_end: true })];
    stripe.subscriptions.retrieve.mockRejectedValueOnce(new Error("down"));
    vi.spyOn(console, "error").mockImplementation(() => {});
    const r = await actionBillingDetails({});
    expect(r.ok && r.view).toMatchObject({ endsOn: PERIOD_END_ISO, trouble: true });
  });

  it("says what a plan whose last payment failed still owes", async () => {
    stripe.subscriptions.retrieve.mockResolvedValue(
      stripeSub({
        status: "past_due",
        latest_invoice: { id: "in_open", status: "open", amount_remaining: 3900 },
      })
    );
    const r = await actionBillingDetails({});
    expect(r.ok && r.view).toMatchObject({
      status: "past_due",
      dueCents: 3900,
      dueInvoice: "in_open",
    });
  });

  it("still shows the plan when Stripe does not answer, and says the rest didn't load", async () => {
    stripe.subscriptions.retrieve.mockRejectedValueOnce(new Error("down"));
    const r = await actionBillingDetails({});
    expect(r.ok && r.view).toMatchObject({ planId: "pro", card: null, trouble: true });
  });

  it("is empty with no renewing plan", async () => {
    rows = [];
    expect(await actionBillingDetails({})).toEqual({ ok: true, view: null });
  });

  it("never sends a development seed to Stripe", async () => {
    rows = [row({ stripe_subscription_id: "sub_dev_1", stripe_customer_id: "cus_dev_1" })];
    const r = await actionBillingDetails({});
    expect(r.ok && r.view?.card).toBeNull();
    expect(stripe.subscriptions.retrieve).not.toHaveBeenCalled();
  });
});

describe("cancelling", () => {
  it("ends the plan at the close of its paid time and keeps the reason", async () => {
    const r = await actionCancelPlan({ reason: "too_expensive", note: "  money is tight " });
    expect(r).toEqual({ ok: true, endsOn: PERIOD_END_ISO });
    expect(stripe.subscriptions.update).toHaveBeenCalledWith("sub_real", {
      cancel_at_period_end: true,
      cancellation_details: { feedback: "too_expensive", comment: "money is tight" },
    });
    // never cancelled on the spot
    expect(JSON.stringify(stripe.subscriptions.update.mock.calls)).not.toContain('"cancel"');
    const saved = writes.find((w) => w.table === "subscriptions" && w.op === "update");
    expect(saved?.values).toMatchObject({ cancel_at_period_end: true });
    expect(saved?.filters).toContainEqual(["eq", "user_id", CLERK]);
    const reason = writes.find((w) => w.table === "plan_cancellations");
    expect(reason?.values).toMatchObject({
      user_id: CLERK,
      plan_id: "pro",
      reason: "too_expensive",
      note: "money is tight",
      ends_at: PERIOD_END_ISO,
    });
  });

  it("refuses without a reason and touches nothing", async () => {
    expect(await actionCancelPlan({ reason: "nope" })).toEqual({
      ok: false,
      error: "Pick a reason first.",
    });
    expect(stripe.subscriptions.update).not.toHaveBeenCalled();
    expect(writes).toHaveLength(0);
  });

  it("refuses for an admin previewing the student", async () => {
    who.ok = false;
    who.error = "You're previewing this student, so changes are off.";
    const r = await actionCancelPlan({ reason: "other" });
    expect(r.ok).toBe(false);
    expect(stripe.subscriptions.update).not.toHaveBeenCalled();
  });

  it("does not cancel twice", async () => {
    stripe.subscriptions.retrieve.mockResolvedValue(stripeSub({ cancel_at_period_end: true }));
    expect(await actionCancelPlan({ reason: "other" })).toEqual({
      ok: true,
      endsOn: PERIOD_END_ISO,
    });
    expect(stripe.subscriptions.update).not.toHaveBeenCalled();
  });

  it("says so when there is no live plan", async () => {
    rows = [row({ status: "canceled" })];
    stripe.subscriptions.retrieve.mockResolvedValue(stripeSub({ status: "canceled" }));
    const r = await actionCancelPlan({ reason: "other" });
    expect(r.ok).toBe(false);
  });

  it("tells the truth when Stripe fails: the plan has not changed", async () => {
    stripe.subscriptions.update.mockRejectedValueOnce(new Error("stripe down"));
    vi.spyOn(console, "error").mockImplementationOnce(() => {});
    const r = await actionCancelPlan({ reason: "other" });
    expect(r).toEqual({
      ok: false,
      error: "That didn't go through, and your plan hasn't changed. Try again.",
    });
    expect(writes).toHaveLength(0);
  });

  it("reports the cancel Stripe made even when our table can't be saved", async () => {
    db.failWrite = true;
    vi.spyOn(console, "error").mockImplementation(() => {});
    const r = await actionCancelPlan({ reason: "other" });
    expect(r).toEqual({ ok: true, endsOn: PERIOD_END_ISO });
    expect(stripe.subscriptions.update).toHaveBeenCalledOnce();
  });
});

describe("keeping the plan after all", () => {
  it("turns the renewal back on and marks the reason as kept", async () => {
    stripe.subscriptions.retrieve.mockResolvedValue(stripeSub({ cancel_at_period_end: true }));
    expect(await actionKeepPlan({})).toEqual({ ok: true, renewsOn: PERIOD_END_ISO });
    expect(stripe.subscriptions.update).toHaveBeenCalledWith("sub_real", {
      cancel_at_period_end: false,
    });
    const kept = writes.find((w) => w.table === "plan_cancellations" && w.op === "update");
    expect(kept?.filters).toContainEqual(["eq", "id", "c1"]);
  });

  it("clears an end time Stripe set on its own page", async () => {
    // our table still says it renews: Stripe's word decides
    stripe.subscriptions.retrieve.mockResolvedValue(stripeSub({ cancel_at: PERIOD_END }));
    await actionKeepPlan({});
    expect(stripe.subscriptions.update).toHaveBeenCalledWith("sub_real", { cancel_at: "" });
  });

  it("reports the keep Stripe made even when our table can't be saved", async () => {
    stripe.subscriptions.retrieve.mockResolvedValue(stripeSub({ cancel_at_period_end: true }));
    db.failWrite = true;
    vi.spyOn(console, "error").mockImplementation(() => {});
    expect(await actionKeepPlan({})).toEqual({ ok: true, renewsOn: PERIOD_END_ISO });
  });

  it("does nothing for a plan that still renews", async () => {
    await actionKeepPlan({});
    expect(stripe.subscriptions.update).not.toHaveBeenCalled();
  });
});

describe("a plan that ends when a Cohort seat opens (founder, 2026-12-28)", () => {
  const OPENS = PERIOD_END + 40 * 86_400;
  const marked = (over: Record<string, unknown> = {}) =>
    stripeSub({ cancel_at: OPENS, metadata: { ends_with_cohort: "cs_seat" }, ...over });

  it("still reads as renewing while a renewal is left, and can be canceled before it", async () => {
    stripe.subscriptions.retrieve.mockResolvedValue(marked());
    const view = { renewsOn: PERIOD_END_ISO, cohortEndsOn: new Date(OPENS * 1000).toISOString() };
    expect(await actionBillingDetails({})).toMatchObject({ view });
    stripe.subscriptions.update.mockResolvedValue(stripeSub({ cancel_at: PERIOD_END }));
    expect(await actionCancelPlan({ reason: "too_expensive" })).toEqual({
      ok: true,
      endsOn: PERIOD_END_ISO,
    });
    expect(stripe.subscriptions.update).toHaveBeenCalledWith(
      "sub_real",
      expect.objectContaining({ cancel_at: PERIOD_END, metadata: { ends_with_cohort: "" } })
    );
  });

  it("reads as ending in its last period, and is not kept past the opening", async () => {
    stripe.subscriptions.retrieve.mockResolvedValue(marked({ cancel_at: PERIOD_END }));
    const kept = await actionKeepPlan({});
    expect(kept).toEqual({ ok: false, error: expect.stringContaining("your Cohort opens") });
    expect(stripe.subscriptions.update).not.toHaveBeenCalled();
  });
});

describe("a new card", () => {
  const intent = (over: Record<string, unknown> = {}) => ({
    status: "succeeded",
    customer: "cus_real",
    metadata: { userId: CLERK, subscription: "sub_real" },
    payment_method: {
      id: "pm_new",
      card: { brand: "mastercard", last4: "4444", exp_month: 3, exp_year: 2030 },
    },
    ...over,
  });

  it("charges the plan to it once Stripe says it is this student's", async () => {
    stripe.setupIntents.retrieve.mockResolvedValue(intent());
    const r = await actionCardSaved({ setupIntentId: "seti_123" });
    expect(r).toEqual({
      ok: true,
      card: { brand: "mastercard", last4: "4444", expMonth: 3, expYear: 2030 },
      due: "none",
      paidCents: null,
      owed: null,
      approveUrl: null,
    });
    expect(stripe.invoices.pay).not.toHaveBeenCalled();
    expect(stripe.subscriptions.update).toHaveBeenCalledWith("sub_real", {
      default_payment_method: "pm_new",
    });
    expect(stripe.customers.update).toHaveBeenCalledWith("cus_real", {
      invoice_settings: { default_payment_method: "pm_new" },
    });
  });

  it.each([
    ["another customer's", { customer: "cus_other" }],
    ["another student's", { metadata: { userId: "user_other", subscription: "sub_real" } }],
    ["another plan's", { metadata: { userId: CLERK, subscription: "sub_other" } }],
    ["an unfinished", { status: "requires_payment_method" }],
  ])("refuses %s card set-up", async (_name, over) => {
    stripe.setupIntents.retrieve.mockResolvedValue(intent(over));
    const r = await actionCardSaved({ setupIntentId: "seti_123" });
    expect(r.ok).toBe(false);
    expect(stripe.subscriptions.update).not.toHaveBeenCalled();
    expect(stripe.customers.update).not.toHaveBeenCalled();
  });

  it("(C) a row our table wrongly marks ended does not refuse a card Stripe's live plan takes", async () => {
    rows = [row({ status: "canceled" })];
    stripe.setupIntents.retrieve.mockResolvedValue(intent());
    expect((await actionCardSaved({ setupIntentId: "seti_123" })).ok).toBe(true);
    stripe.subscriptions.retrieve.mockResolvedValue(stripeSub({ status: "canceled" }));
    expect((await actionCardSaved({ setupIntentId: "seti_123" })).ok).toBe(false);
  });

  it("still saves the card when the customer's default can't be set", async () => {
    stripe.setupIntents.retrieve.mockResolvedValue(intent());
    stripe.customers.update.mockRejectedValueOnce(new Error("stripe busy"));
    vi.spyOn(console, "error").mockImplementation(() => {});
    expect((await actionCardSaved({ setupIntentId: "seti_123" })).ok).toBe(true);
  });

  describe("on a plan whose last payment failed", () => {
    const OPEN = { id: "in_open", status: "open", amount_remaining: 3900 };
    const SHOWN = { invoiceId: "in_open", cents: 3900 };
    const save = (pay?: unknown) =>
      actionCardSaved({ setupIntentId: "seti_123", ...(pay ? { pay } : {}) });
    const owing = (invoice: Record<string, unknown> = OPEN) => {
      rows = [row({ status: "past_due" })];
      stripe.setupIntents.retrieve.mockResolvedValue(intent());
      stripe.subscriptions.retrieve.mockResolvedValue(
        stripeSub({ status: "past_due", latest_invoice: invoice })
      );
    };
    const openLeft = (left: Record<string, unknown>[]) =>
      stripe.invoices.list.mockImplementation(async (q: { status?: string }) =>
        q.status === "open" ? { data: left } : { data: [] }
      );

    it("pays the payment the page showed, once, with an idempotency key", async () => {
      owing();
      openLeft([]);
      stripe.invoices.pay.mockResolvedValue({ id: "in_open", status: "paid" });
      expect(await save(SHOWN)).toMatchObject({
        ok: true,
        due: "paid",
        paidCents: 3900,
        owed: null,
      });
      expect(stripe.invoices.pay).toHaveBeenCalledOnce();
      expect(stripe.invoices.pay).toHaveBeenCalledWith(
        "in_open",
        { payment_method: "pm_new" },
        { idempotencyKey: "karman-pay-in_open-pm_new" }
      );
    });

    it("(a) only saves the card when the page showed plain Save card, and says what is owed now", async () => {
      owing();
      expect(await save()).toMatchObject({ ok: true, due: "none", owed: SHOWN });
      expect(stripe.invoices.pay).not.toHaveBeenCalled();
    });

    it.each([
      ["another invoice", { invoiceId: "in_other", cents: 3900 }],
      ["another amount", { invoiceId: "in_open", cents: 6900 }],
    ])("(a) pays nothing when the page showed %s", async (_name, pay) => {
      owing();
      expect(await save(pay)).toMatchObject({ due: "none", owed: SHOWN });
      expect(stripe.invoices.pay).not.toHaveBeenCalled();
    });

    it("(b) goes by Stripe's status, not our table: a renewal that failed after the table was written", async () => {
      owing();
      rows = [row({ status: "active" })];
      openLeft([]);
      stripe.invoices.pay.mockResolvedValue({ id: "in_open", status: "paid" });
      expect(await save(SHOWN)).toMatchObject({ due: "paid" });
    });

    it("(c) a failed answer on a payment that went through: Stripe's invoice says paid", async () => {
      owing();
      openLeft([]);
      stripe.invoices.pay.mockRejectedValue(new Error("timeout"));
      stripe.invoices.retrieve.mockResolvedValue({ id: "in_open", status: "paid" });
      vi.spyOn(console, "error").mockImplementation(() => {});
      expect(await save(SHOWN)).toMatchObject({ due: "paid", paidCents: 3900 });
    });

    it("(c) a bank check is handed back for approval, not called declined", async () => {
      owing();
      stripe.invoices.pay.mockRejectedValue(
        Object.assign(new Error("needs approval"), { code: "authentication_required" })
      );
      stripe.invoices.retrieve.mockResolvedValue({
        id: "in_open",
        status: "open",
        hosted_invoice_url: "https://invoice.stripe.com/i/open",
      });
      vi.spyOn(console, "error").mockImplementation(() => {});
      expect(await save(SHOWN)).toMatchObject({
        due: "confirm",
        approveUrl: "https://invoice.stripe.com/i/open",
        owed: SHOWN,
      });
    });

    it("says plainly when the bank declines, and keeps the card", async () => {
      owing();
      stripe.invoices.pay.mockRejectedValue(new Error("card_declined"));
      stripe.invoices.retrieve.mockResolvedValue({ id: "in_open", status: "open" });
      vi.spyOn(console, "error").mockImplementation(() => {});
      expect(await save(SHOWN)).toMatchObject({ ok: true, due: "declined", owed: SHOWN });
      expect(stripe.subscriptions.update).toHaveBeenCalledWith("sub_real", {
        default_payment_method: "pm_new",
      });
    });

    it("(c) an older open payment left over: never says all is paid", async () => {
      owing();
      openLeft([{ id: "in_older", amount_remaining: 6900, created: 1 }]);
      stripe.invoices.pay.mockResolvedValue({ id: "in_open", status: "paid" });
      expect(await save(SHOWN)).toMatchObject({
        due: "paid",
        owed: { invoiceId: "in_older", cents: 6900 },
      });
    });

    it("(C) a failed payment that Stripe can't be asked about after: unknown, never declined", async () => {
      owing();
      stripe.invoices.pay.mockRejectedValue(new Error("timeout"));
      stripe.invoices.retrieve.mockRejectedValue(new Error("down"));
      vi.spyOn(console, "error").mockImplementation(() => {});
      expect(await save(SHOWN)).toMatchObject({ ok: true, due: "unknown", owed: SHOWN });
    });

    it("pays nothing once the invoice is no longer open", async () => {
      owing({ id: "in_open", status: "paid", amount_remaining: 0 });
      expect(await save(SHOWN)).toMatchObject({ due: "none", owed: null });
      expect(stripe.invoices.pay).not.toHaveBeenCalled();
    });
  });

  it("refuses an id that is not a card set-up", async () => {
    expect((await actionCardSaved({ setupIntentId: "pi_123" })).ok).toBe(false);
    expect(stripe.setupIntents.retrieve).not.toHaveBeenCalled();
  });
});

describe("opening the card form", () => {
  // billing test, 2026-12-17: Stripe's settings offered BLIK and Pix for a new card
  it("asks Stripe for cards only (wallets that pay by card included), never its other ways", async () => {
    vi.stubEnv("NEXT_PUBLIC_STRIPE_PUBLISHABLE_KEY", "pk_test_x");
    stripe.setupIntents.create.mockResolvedValue({ client_secret: "seti_1_secret" });
    expect(await actionCardSetup({})).toMatchObject({ ok: true });
    const asked = stripe.setupIntents.create.mock.calls[0][0];
    expect(asked.payment_method_types).toEqual(["card"]);
    expect(asked).not.toHaveProperty("automatic_payment_methods");
    vi.unstubAllEnvs();
  });
});

describe("who pays, decides (review of PR 406, 2026-12-17)", () => {
  const CHILD = "6f1c1f0e-8f9a-4c7e-9a51-0d2b2f9b8d11";
  const ok = { ok: true };

  it("a student whose parent pays reads the plan and its dates: no price, card, receipts or amounts", async () => {
    who.payer = false;
    stripe.subscriptions.retrieve.mockResolvedValue(
      stripeSub({
        status: "past_due",
        latest_invoice: { id: "in_open", status: "open", amount_remaining: 3900 },
      })
    );
    const r = await actionBillingDetails({});
    expect(r.ok && r.view).toMatchObject({
      planId: "pro",
      price: null,
      renewsOn: PERIOD_END_ISO,
      card: null,
      receipts: [],
      dueCents: null,
      dueInvoice: null,
      payer: false,
    });
    expect(stripe.invoices.list).not.toHaveBeenCalled();
    expect(stripe.customers.retrieve).not.toHaveBeenCalled();
  });

  it("refuses every change, the card and the payment to anyone who does not pay", async () => {
    who.payer = false;
    const refused = { ok: false, error: "Your parent pays for this plan. Ask them to change it." };
    expect(await actionCancelPlan({ reason: "too_expensive" })).toEqual(refused);
    expect(await actionKeepPlan({})).toEqual(refused);
    expect(await actionCardSetup({})).toEqual(refused);
    expect(
      await actionCardSaved({ setupIntentId: "seti_1", pay: { invoiceId: "in_1", cents: 3900 } })
    ).toEqual(refused);
    expect(stripe.subscriptions.update).not.toHaveBeenCalled();
    expect(stripe.setupIntents.create).not.toHaveBeenCalled();
    expect(stripe.invoices.pay).not.toHaveBeenCalled();
    expect(writes).toEqual([]);
    who.parent = true;
    const other = { ok: false, error: "Only the person who pays for this plan can change it." };
    expect(await actionCancelPlan({ reason: "other", child: CHILD })).toEqual(other);
  });

  it("the paying parent acts for the child they name", async () => {
    who.parent = true;
    expect(await actionCancelPlan({ reason: "too_expensive", child: CHILD })).toMatchObject(ok);
    const { billingFor } = await import("./billing-payer");
    expect(billingFor).toHaveBeenCalledWith(CHILD, true);
    const bad = await actionCancelPlan({ reason: "too_expensive", child: "user_other" });
    expect(bad.ok).toBe(false);
  });
});

describe("Pro for 12 months, set to end with them", () => {
  it("cannot be kept past them, which would charge a second year", async () => {
    rows = [row({ billing_term: "year" })];
    stripe.subscriptions.retrieve.mockResolvedValue(stripeSub({ cancel_at_period_end: true }));
    expect((await actionKeepPlan({})).ok).toBe(false);
    expect(stripe.subscriptions.update).not.toHaveBeenCalled();
  });

  it("can still be kept when it was canceled in its free days", async () => {
    rows = [row({ billing_term: "year", status: "trialing" })];
    stripe.subscriptions.retrieve.mockResolvedValue(
      stripeSub({ status: "trialing", cancel_at_period_end: true })
    );
    expect((await actionKeepPlan({})).ok).toBe(true);
    expect(stripe.subscriptions.update).toHaveBeenCalledWith("sub_real", {
      cancel_at_period_end: false,
    });
  });

  it("reads as paid through its last day; in the free days its payment is still to come", () => {
    const side = { card: null, receipts: [] };
    const year = row({ billing_term: "year", cancel_at_period_end: true });
    expect(billingView(year, side).paidThrough).toBe(PERIOD_END_ISO);
    const trial = row({ billing_term: "year", status: "trialing" });
    expect(billingView(trial, side)).toMatchObject({
      paidThrough: null,
      renewsOn: PERIOD_END_ISO,
    });
  });
});
