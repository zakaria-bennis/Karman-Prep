// One free trial per card. Invented ids only.
import { beforeEach, describe, expect, it, vi } from "vitest";
import type Stripe from "stripe";

const m = vi.hoisted(() => ({
  rows: [] as { card_hash: string; stripe_subscription_id: string }[],
  dbError: null as null | { code?: string; message: string },
  pm: vi.fn(),
  update: vi.fn(),
  retrieve: vi.fn(),
  alert: vi.fn(async () => {}),
  second: vi.fn(async (_student: string, _sub: unknown) => false),
}));
vi.mock("./two-pro", () => ({ endSecondTrial: m.second }));
vi.mock("./alerts", () => ({ alertOnce: m.alert }));
vi.mock("@/lib/integrations/stripe/client", () => ({
  stripe: {
    paymentMethods: { retrieve: m.pm },
    subscriptions: { update: m.update, retrieve: m.retrieve },
  },
}));
vi.mock("@/lib/supabase/server", () => ({
  // the table's two unique columns, as the migration makes them
  createAdminClient: () => ({
    from: () => {
      let found = m.rows;
      const query = {
        select: () => query,
        eq: (col: "card_hash" | "stripe_subscription_id", v: string) => {
          found = found.filter((r) => r[col] === v);
          return query;
        },
        limit: () => query,
        maybeSingle: async () => ({ data: found[0] ?? null, error: m.dbError }),
        insert: async (row: (typeof m.rows)[number]) => {
          const taken = m.rows.some(
            (r) =>
              r.card_hash === row.card_hash ||
              r.stripe_subscription_id === row.stripe_subscription_id
          );
          if (taken) return { error: { code: "23505", message: "duplicate" } };
          m.rows.push(row);
          return { error: null };
        },
      };
      return query;
    },
  }),
}));
import { cardHash, oneTrialPerCard, steadyId, trialOutcome } from "./one-trial";

const card = (fingerprint: string | null) =>
  ({ id: "pm_1", type: "card", card: { fingerprint } }) as unknown as Stripe.PaymentMethod;
const plan = (id: string, over: Record<string, unknown> = {}) =>
  ({
    id,
    status: "trialing",
    default_payment_method: "pm_1",
    cancel_at_period_end: false,
    cancel_at: null,
    metadata: { userId: "someone", planId: "pro", term: "month", trial_rule: "one-per-card" },
    items: { data: [{ price: { metadata: { plan_id: "pro", term: "month" } } }] },
    ...over,
  }) as unknown as Stripe.Subscription;

beforeEach(() => {
  vi.clearAllMocks();
  vi.stubEnv("CRON_SECRET", "synthetic-not-a-secret");
  m.rows = [];
  m.dbError = null;
  m.pm.mockResolvedValue(card("fp_one"));
  m.update.mockImplementation(async (id: string) =>
    plan(id, { status: "active", metadata: { trial_ended: "card-had-one" } })
  );
  vi.spyOn(console, "error").mockImplementation(() => {});
});

describe("one free trial per card", () => {
  it("a card's first trial runs, and asking again is safe", async () => {
    for (let i = 0; i < 3; i++)
      expect((await oneTrialPerCard(plan("sub_a"))).status).toBe("trialing");
    await Promise.all([oneTrialPerCard(plan("sub_a")), oneTrialPerCard(plan("sub_a"))]);
    expect(m.rows).toHaveLength(1);
    expect(m.update).not.toHaveBeenCalled();
    expect(console.error).not.toHaveBeenCalled();
  });

  it("the page and Stripe's message can ask together", async () => {
    const both = await Promise.all([
      oneTrialPerCard(plan("sub_a")),
      oneTrialPerCard(plan("sub_a")),
    ]);
    expect(both.map((s) => s.status)).toEqual(["trialing", "trialing"]);
    expect(m.rows).toHaveLength(1);
    expect(console.error).not.toHaveBeenCalled();
    expect(m.update).not.toHaveBeenCalled();
  });

  it("keeps the coded form of the card and the plan, and nothing else", async () => {
    await oneTrialPerCard(plan("sub_a"));
    expect(m.rows).toEqual([
      { card_hash: expect.stringMatching(/^[0-9a-f]{64}$/), stripe_subscription_id: "sub_a" },
    ]);
    expect(JSON.stringify(m.rows)).not.toContain("fp_one");
  });

  it("a card that had a trial pays now, and a repeat is the same request to Stripe", async () => {
    await oneTrialPerCard(plan("sub_a"));
    expect((await oneTrialPerCard(plan("sub_b"))).status).toBe("active");
    await oneTrialPerCard(plan("sub_b"));
    expect(m.update).toHaveBeenCalledTimes(2);
    expect(m.update.mock.calls[0]).toEqual(m.update.mock.calls[1]);
    expect(m.update.mock.calls[0]).toEqual([
      "sub_b",
      expect.objectContaining({ trial_end: "now", payment_behavior: "allow_incomplete" }),
      { idempotencyKey: "one-trial:sub_b" },
    ]);
    // the plan as it now stands is left alone
    await oneTrialPerCard(plan("sub_b", { status: "active" }));
    await oneTrialPerCard(plan("sub_b", { status: "past_due" }));
    expect(m.update).toHaveBeenCalledTimes(2);
  });

  it("a second plan for a student who has Pro is stopped before the card pays, whoever asks", async () => {
    await oneTrialPerCard(plan("sub_a"));
    m.second.mockResolvedValueOnce(true);
    m.retrieve.mockResolvedValueOnce(plan("sub_b", { status: "canceled" }));
    expect((await oneTrialPerCard(plan("sub_b"))).status).toBe("canceled");
    expect(m.second).toHaveBeenCalledWith("someone", expect.objectContaining({ id: "sub_b" }));
    expect(m.update).not.toHaveBeenCalled();
  });

  it("takes nothing while it cannot tell whether the plan is a second one", async () => {
    await oneTrialPerCard(plan("sub_a"));
    m.second.mockRejectedValueOnce(new Error("no answer"));
    expect((await oneTrialPerCard(plan("sub_b"))).status).toBe("trialing");
    expect(m.update).not.toHaveBeenCalled();
  });

  it("a trial that was canceled still counts", async () => {
    await oneTrialPerCard(plan("sub_a"));
    await oneTrialPerCard(plan("sub_a", { status: "canceled" }));
    await oneTrialPerCard(plan("sub_b"));
    expect(m.update).toHaveBeenCalledOnce();
  });

  it("a plan is checked once", async () => {
    m.pm.mockResolvedValueOnce(card("fp_two"));
    await oneTrialPerCard(plan("sub_a"));
    await oneTrialPerCard(plan("sub_b"));
    expect((await oneTrialPerCard(plan("sub_a"))).status).toBe("trialing");
    expect(m.update).not.toHaveBeenCalled();
  });

  it("leaves a plan sold before the rule, or already canceled", async () => {
    await oneTrialPerCard(plan("sub_a"));
    await oneTrialPerCard(plan("sub_b", { metadata: { planId: "pro" } }));
    await oneTrialPerCard(plan("sub_c", { cancel_at_period_end: true }));
    await oneTrialPerCard(plan("sub_d", { cancel_at: 1_800_000_000 }));
    expect(m.update).not.toHaveBeenCalled();
  });

  it("looks only at a plan sold with free days, while they run", async () => {
    await oneTrialPerCard(plan("sub_a", { status: "active" }));
    await oneTrialPerCard(
      plan("sub_b", { items: { data: [{ price: { metadata: { plan_id: "school" } } }] } })
    );
    expect(m.rows).toEqual([]);
    expect(m.pm).not.toHaveBeenCalled();
  });
});

describe("a failed read or request never throws, and is logged", () => {
  const unchanged = async (sub = plan("sub_b")) => {
    expect(await oneTrialPerCard(sub)).toBe(sub);
    expect(m.update).not.toHaveBeenCalled();
    expect(console.error).toHaveBeenCalledOnce();
  };
  it("the database does not answer, or has no such table yet", async () => {
    m.dbError = { code: "42P01", message: "relation does not exist" };
    await unchanged();
  });
  it("Stripe does not say what the card is", async () => {
    m.pm.mockRejectedValue(new Error("Synthetic outage"));
    await unchanged();
    expect(m.alert).not.toHaveBeenCalled();
  });
  it("the plan has no card on it yet", () =>
    unchanged(plan("sub_b", { default_payment_method: null })));
  it("the server has no secret", async () => {
    vi.stubEnv("CRON_SECRET", "");
    await unchanged();
    // the founder is told, on one key a day
    expect(m.alert).toHaveBeenCalledWith(
      expect.stringMatching(/^trial-setting:\d{4}-\d\d-\d\d$/),
      "setup",
      expect.objectContaining({ subject: expect.stringContaining("CRON_SECRET") })
    );
  });

  it("Stripe refuses the change: the plan is read again, never written over with an older one", async () => {
    await oneTrialPerCard(plan("sub_a"));
    m.update.mockRejectedValue(new Error("Synthetic conflict"));
    m.retrieve.mockResolvedValueOnce(plan("sub_b", { status: "active" }));
    expect((await oneTrialPerCard(plan("sub_b"))).status).toBe("active");
    m.retrieve.mockRejectedValueOnce(new Error("Synthetic outage"));
    expect((await oneTrialPerCard(plan("sub_b"))).status).toBe("trialing");
  });
});

it("reads the steady id of every way a trial can start with", () => {
  const of = (pm: unknown) => steadyId(pm as Stripe.PaymentMethod);
  expect(of(card("fp"))).toBe("card:fp");
  expect(of({ type: "us_bank_account", us_bank_account: { fingerprint: "ba" } })).toBe(
    "us_bank_account:ba"
  );
  expect(of({ type: "cashapp", cashapp: { buyer_id: "buyer" } })).toBe("cashapp:buyer");
  expect(of({ type: "link", link: { email: " Pat@Example.com " } })).toBe("link:pat@example.com");
  expect(of(card(null))).toBeNull();
  // each way to pay has its own coded form
  expect(cardHash("card:x", "s")).not.toBe(cardHash("cashapp:x", "s"));
  expect(cardHash("card:x", "s")).not.toBe(cardHash("card:x", "t"));
});

it("says what the free days came to", () => {
  const ended = { metadata: { trial_ended: "card-had-one" } };
  const of = (over: Record<string, unknown>) => trialOutcome(plan("sub_a", over));
  expect(of({})).toBe("running");
  expect(of({ status: "active" })).toBeNull();
  expect(of({ ...ended, status: "active", latest_invoice: { status: "paid" } })).toBe("paid");
  expect(of({ ...ended, status: "active", latest_invoice: { status: "open" } })).toBe("clearing");
  expect(of({ ...ended, status: "past_due" })).toBe("unpaid");
});

describe("the tutor plan's own free trial", () => {
  const tutor = (id: string) =>
    plan(id, {
      metadata: {
        userId: "someone",
        planId: "tutor-affiliate",
        term: "month",
        trial_rule: "one-per-card",
      },
      items: { data: [{ price: { metadata: { plan_id: "tutor-affiliate", term: "month" } } }] },
    });

  it("runs once per card: a second tutor on it pays from the first day", async () => {
    expect((await oneTrialPerCard(tutor("sub_t1"))).status).toBe("trialing");
    expect(m.update).not.toHaveBeenCalled();
    expect((await oneTrialPerCard(tutor("sub_t2"))).status).toBe("active");
    expect(m.update.mock.calls[0][0]).toBe("sub_t2");
  });

  it("is counted apart from Pro's, either way round", async () => {
    await oneTrialPerCard(plan("sub_pro"));
    expect((await oneTrialPerCard(tutor("sub_t1"))).status).toBe("trialing");
    expect(m.update).not.toHaveBeenCalled();
  });
});
