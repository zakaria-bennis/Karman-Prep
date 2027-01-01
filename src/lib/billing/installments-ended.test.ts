// A Cohort installment plan canceled before every installment is paid (founder, 2026-12-17: "Pause
// and email me"): what the webhook and the daily job do, with events twice and out of order.
import { beforeEach, describe, expect, it, vi } from "vitest";

const WEEK = 7 * 24 * 3600;
const T = 1_800_000_000; // the end of the fortnight now running

const s = vi.hoisted(() => ({
  sub: {} as Record<string, unknown>,
  invoices: [] as {
    status: string;
    amount_paid: number;
    amount_due?: number;
    attempted?: boolean;
    next_payment_attempt?: number | null;
  }[],
  refunded: false,
  readFails: false,
  /** Every email claimed, by key (a key sends once). */
  sent: new Map<string, { subject: string; lines: string[] }>(),
  paused: [] as string[],
  updates: [] as unknown[][],
  schedules: [] as Record<string, unknown>[],
}));

vi.mock("server-only", () => ({}));
vi.mock("@/lib/integrations/stripe/client", () => ({
  stripe: {
    testHelpers: { testClocks: { retrieve: async () => ({ frozen_time: T + 3600 }) } },
    subscriptionSchedules: { list: async () => ({ data: s.schedules }) },
    subscriptions: { update: async (...a: unknown[]) => void s.updates.push(a) },
    invoices: {
      list: async () => {
        if (s.readFails) throw new Error("Synthetic Stripe outage");
        return { data: s.invoices };
      },
    },
    checkout: {
      sessions: {
        retrieve: async () => ({
          payment_intent: {
            latest_charge: {
              amount: 9500,
              amount_refunded: s.refunded ? 9500 : 0,
              refunded: s.refunded,
            },
          },
        }),
      },
    },
  },
}));
vi.mock("./stripe-events", () => ({
  installmentPlan: async (id: string) =>
    id === "sub_inst"
      ? { sub: { id, ...s.sub }, deposit: "cs_deposit", userId: "user_kid", reservationId: null }
      : null,
  payerOf: async () => ({
    name: "Dana Lee",
    email: "dana@example.com",
    phone: null,
    role: "parent",
  }),
  setCohortPaused: async (deposit: string) => (s.paused.push(deposit), 1),
}));
vi.mock("./alerts", () => ({
  alertOnce: async (key: string, _kind: string, t: { subject: string; lines: string[] }) => {
    if (!s.sent.has(key)) s.sent.set(key, t);
  },
}));
vi.mock("@/lib/supabase/server", () => ({
  createAdminClient: () => {
    let table = "";
    const q: Record<string, unknown> = {
      from: (t: string) => ((table = t), q),
      select: () => q,
      eq: () => q,
      like: () => q,
      gte: () => q,
      maybeSingle: async () => ({
        data: table === "users" ? { first_name: "Ava", last_name: "Lee" } : null,
      }),
      then: (done: (r: unknown) => unknown) =>
        done({
          data: [...s.sent.keys()]
            .filter((k) => k.startsWith("installments-ended:"))
            .map((k) => ({ external_event_id: k })),
          error: null,
        }),
    };
    return q;
  },
}));

const { onInstallmentsChange, sweepEndedInstallments, endedEarly, newestFailed, pauseIfUnpaid } =
  await import("./installments-ended");

const paid = (n: number) =>
  Array.from({ length: n }, () => ({ status: "paid", amount_paid: 30000 }));
const subWith = (over: Record<string, unknown>) => ({
  status: "active",
  schedule: "sub_sched_1",
  start_date: T - 2 * WEEK,
  cancel_at: null,
  cancel_at_period_end: false,
  ended_at: null,
  items: { data: [{ current_period_end: T, price: { unit_amount: 30000 } }] },
  ...over,
});
const emails = () => [...s.sent.values()];

beforeEach(() => {
  s.sub = subWith({});
  s.invoices = paid(1);
  s.refunded = false;
  s.readFails = false;
  s.sent = new Map();
  s.paused = [];
  s.updates = [];
  s.schedules = [];
});

describe("the parent presses Cancel plan after the first installment", () => {
  it("emails the founder at once, and pauses nothing before the paid fortnight runs out", async () => {
    s.sub = subWith({ cancel_at: T });
    expect(await onInstallmentsChange("sub_inst", T - WEEK)).toBe(true);
    expect(s.paused).toEqual([]);
    const [mail] = emails();
    expect(mail.subject).toBe("Cohort installments canceled: Ava Lee, 2 of 3 unpaid");
    expect(mail.lines).toContain("2 installments are unpaid: $600 in all.");
    expect(mail.lines.join(" ")).toContain("pauses on January 15");
    expect(mail.lines).toContain("Name: Dana Lee");
  });

  it("the same event twice, or the update and the end, send one email", async () => {
    s.sub = subWith({ cancel_at: T });
    await onInstallmentsChange("sub_inst", T - WEEK);
    await onInstallmentsChange("sub_inst", T - WEEK);
    // Stripe ends it when the fortnight runs out: the pause, and no second email
    s.sub = subWith({ status: "canceled", cancel_at: T, ended_at: T });
    await onInstallmentsChange("sub_inst", T);
    await onInstallmentsChange("sub_inst", T);
    expect(s.sent.size).toBe(1);
    expect(s.paused).toEqual(["cs_deposit", "cs_deposit"]); // a conditional update: once in effect
  });

  it("an end that arrives before the update still emails once, and pauses", async () => {
    s.sub = subWith({ status: "canceled", cancel_at: T, ended_at: T });
    await onInstallmentsChange("sub_inst", T + 5);
    s.sub = subWith({ status: "canceled", cancel_at: T, ended_at: T }); // the late update reads Stripe now
    await onInstallmentsChange("sub_inst", T + 10);
    expect(s.sent.size).toBe(1);
    expect(emails()[0].lines.join(" ")).toContain("access is paused now");
    expect(s.paused.length).toBeGreaterThan(0);
  });

  it("undone before the date: nothing pauses, and the founder hears it", async () => {
    s.sub = subWith({ cancel_at: T });
    await onInstallmentsChange("sub_inst", T - WEEK);
    // Stripe's "Cancel plan" let go of the schedule; "Reactivate plan" leaves no end at all
    s.sub = subWith({ schedule: null });
    await onInstallmentsChange("sub_inst", T - 3600);
    await onInstallmentsChange("sub_inst", T - 3600);
    expect(s.paused).toEqual([]);
    // so it is given the schedule's own end back: billed for the last installment, then done
    expect(s.updates[0]).toEqual([
      "sub_inst",
      { cancel_at: T + 4 * WEEK, proration_behavior: "none" },
    ]);
    expect(emails().map((m) => m.subject)).toEqual([
      "Cohort installments canceled: Ava Lee, 2 of 3 unpaid",
      "Cohort installments back on: Ava Lee",
    ]);
  });
});

describe("never pauses a family that finished paying", () => {
  it("all three paid: the plan's own end changes nothing", async () => {
    s.invoices = paid(3);
    s.sub = subWith({ status: "canceled", cancel_at: T, ended_at: T });
    await onInstallmentsChange("sub_inst", T);
    expect(s.paused).toEqual([]);
    expect(s.sent.size).toBe(0);
  });

  it("a refunded deposit: the refund already took the seat back", async () => {
    s.refunded = true;
    s.sub = subWith({ status: "canceled", ended_at: T - WEEK });
    await onInstallmentsChange("sub_inst", T);
    expect(s.paused).toEqual([]);
    expect(s.sent.size).toBe(0);
  });

  it("a plan that is not an installment plan is left to the usual code", async () => {
    expect(await onInstallmentsChange("sub_pro", T)).toBe(false);
  });

  it("when Stripe cannot be read: no pause, the founder is told once", async () => {
    s.readFails = true;
    s.sub = subWith({ status: "canceled", ended_at: T });
    await onInstallmentsChange("sub_inst", T);
    await onInstallmentsChange("sub_inst", T);
    expect(s.paused).toEqual([]);
    expect(emails().map((m) => m.subject)).toEqual([
      "Cohort installments ended, but Stripe could not be read",
    ]);
  });
});

describe("an immediate cancel mid-fortnight", () => {
  it("keeps the days paid for; the daily job pauses once they run out", async () => {
    s.invoices = paid(2);
    s.sub = subWith({ status: "canceled", ended_at: T - WEEK });
    await onInstallmentsChange("sub_inst", T - WEEK);
    expect(s.paused).toEqual([]);
    expect(emails()[0].subject).toBe("Cohort installments canceled: Ava Lee, 1 of 3 unpaid");
    // ended already: there is no cancel left to undo
    expect(emails()[0].lines.join(" ")).not.toContain("undoes");
    expect(await sweepEndedInstallments(T - 3600)).toBe(1);
    expect(s.paused).toEqual([]);
    await sweepEndedInstallments(T + 3600);
    expect(s.paused).toEqual(["cs_deposit"]);
    expect(s.sent.size).toBe(1);
  });
});

describe("a late 'paid' event for an older installment", () => {
  it("does not turn an early-ended plan back on once its time is over", async () => {
    s.sub = subWith({ status: "canceled", cancel_at: T, ended_at: T });
    const plan = {
      sub: { id: "sub_inst", ...s.sub },
      deposit: "cs_deposit",
      userId: null,
      reservationId: null,
    };
    expect(await endedEarly(plan as never, T + 60)).toBe(true);
    s.invoices = paid(3);
    expect(await endedEarly(plan as never, T + 60)).toBe(false);
  });
});

describe("a late 'paid' event after the deposit was refunded", () => {
  it("does not turn the Cohort back on, whatever became of the installments", async () => {
    s.refunded = true;
    for (const status of ["active", "canceled"]) {
      const sub = { id: "sub_inst", ...subWith({ status }) };
      const plan = { sub, deposit: "cs_deposit", userId: null, reservationId: null };
      expect(await endedEarly(plan as never, T)).toBe(true);
    }
  });
});

describe("a seat taken after its installments began", () => {
  const made = (over: Record<string, unknown> = {}) => ({
    metadata: { checkout_session: "cs_deposit" },
    subscription: "sub_inst",
    released_subscription: null,
    ...over,
  });
  const failed = { status: "open", amount_paid: 0, amount_due: 30000, attempted: true };

  it("starts paused when an installment has failed for good", async () => {
    s.schedules = [made()];
    s.invoices = [{ ...failed, next_payment_attempt: null }, ...paid(1)];
    await pauseIfUnpaid("cs_deposit", "cus_1");
    expect(s.paused).toEqual(["cs_deposit"]);
  });

  it("starts paused when the plan was canceled and has run out", async () => {
    s.schedules = [made({ subscription: null, released_subscription: "sub_inst" })];
    s.sub = subWith({ status: "canceled", cancel_at: T, ended_at: T, test_clock: "clock_1" });
    await pauseIfUnpaid("cs_deposit", "cus_1");
    expect(s.paused).toEqual(["cs_deposit"]);
  });

  it("is not paused while Stripe still tries, once paid, or before anything is scheduled", async () => {
    await pauseIfUnpaid("cs_deposit", "cus_1");
    s.schedules = [made()];
    await pauseIfUnpaid("cs_deposit", "cus_1");
    s.invoices = [{ ...failed, next_payment_attempt: T }, ...paid(1)];
    await pauseIfUnpaid("cs_deposit", "cus_1");
    expect(s.paused).toEqual([]);
  });

  it("is taken all the same when Stripe cannot be read", async () => {
    s.schedules = [made()];
    s.readFails = true;
    await expect(pauseIfUnpaid("cs_deposit", "cus_1")).resolves.toBeUndefined();
    expect(s.paused).toEqual([]);
  });
});

describe("a plan on a Stripe test clock (test mode only)", () => {
  it("is judged by the clock's time, so a test that moves it sees the pause fall due", async () => {
    s.sub = subWith({ status: "canceled", cancel_at: T, ended_at: T, test_clock: "clock_1" });
    await onInstallmentsChange("sub_inst"); // the real time is before T; the clock is past it
    expect(s.paused).toEqual(["cs_deposit"]);
  });
});

describe("a failed installment", () => {
  it("while Stripe still tries it: no cancel email and no pause from here", async () => {
    s.invoices = [{ status: "open", amount_paid: 0, amount_due: 30000 }, ...paid(1)];
    s.sub = subWith({ status: "past_due", cancel_at: T + 2 * WEEK });
    await onInstallmentsChange("sub_inst", T);
    expect(s.sent.size).toBe(0);
    expect(s.paused).toEqual([]);
  });

  it("once Stripe ends the plan over it: paused, and the email says why", async () => {
    s.invoices = [{ status: "open", amount_paid: 0, amount_due: 30000 }, ...paid(1)];
    s.sub = subWith({
      status: "canceled",
      ended_at: T,
      cancellation_details: { reason: "payment_failed" },
    });
    await onInstallmentsChange("sub_inst", T);
    expect(s.paused).toEqual(["cs_deposit"]);
    const [mail] = emails();
    expect(mail.lines[0]).toBe(
      "Stripe ended Ava Lee's Cohort installment plan after a payment failed."
    );
    expect(mail.lines).toContain("2 installments are unpaid: $600 in all.");
  });
});

describe("the newest installment", () => {
  const lost = { status: "open", amount_paid: 0, amount_due: 30000, attempted: true };
  it("has failed only once Stripe has stopped trying it, and never while it is paid", async () => {
    s.invoices = [{ ...lost, next_payment_attempt: null }, ...paid(1)];
    expect(await newestFailed("sub_inst")).toBe(true);
    s.invoices = [{ ...lost, next_payment_attempt: T }, ...paid(1)];
    expect(await newestFailed("sub_inst")).toBe(false);
    s.invoices = paid(2);
    expect(await newestFailed("sub_inst")).toBe(false);
  });
});
