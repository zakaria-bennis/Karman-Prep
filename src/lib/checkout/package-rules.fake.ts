// The stand-in tables and Stripe that the package-rules tests share (package-rules.test.ts and
// package-rules.kept.test.ts). Each test file mocks its modules with these, by dynamic import, so both
// see the same rows.
import { vi } from "vitest";

type FakeSub = {
  status: string;
  created: number;
  cancel_at?: number | null;
  cancel_at_period_end?: boolean;
  metadata?: Record<string, string>;
};

/** A small stand-in for the tables package-rules reads and writes. */
export const m = {
  subs: [] as {
    user_id: string;
    stripe_subscription_id: string;
    plan_id: string;
    status: string;
    billing_term?: string;
    stripe_customer_id?: string;
    cancel_at?: string | null;
  }[],
  /** cohort_deposits: seats that open two weeks before their first class */
  deposits: [] as Record<string, unknown>[],
  /** What getPlan says of a seat that has not opened yet */
  cohortOpens: undefined as { at: string | null } | undefined,
  grants: [] as {
    user_id: string;
    plan_id: string;
    source?: string;
    source_ref?: string;
    revoked_at: string | null;
  }[],
  members: [] as { user_id: string; left_at: string | null }[],
  seats: [] as { clerk_user_id: string; status: string }[],
  users: [] as { id: string; clerk_id: string; sat_test_date: string | null; first_name: string }[],
  events: [] as { source: string; external_event_id: string }[],
  updates: [] as { id: string; status: string }[],
  /** Stripe's side: each subscription's status and when it started (seconds) */
  stripeSubs: {} as Record<string, FakeSub | undefined>,
  charge: { refunded: false, amount_refunded: 0, disputed: false } as {
    refunded: boolean;
    amount_refunded: number;
    disputed: boolean;
    created?: number;
  },
  /** Stripe's list of a customer's subscriptions (a plan whose record has not arrived) */
  listed: [] as { id: string; status: string; created: number; metadata: Record<string, string> }[],
  list: vi.fn(),
  sessionRetrieve: vi.fn(),
  /** Who the plan's Stripe customer belongs to. */
  payer: "user_1",
  planIds: [] as string[],
  planFails: false,
  hours: [] as { user_id: string; hours: number }[],
  retrieve: vi.fn(),
  cancel: vi.fn(),
  update: vi.fn(),
  piUpdate: vi.fn(async () => ({})),
  /** What the payment's receipt says before a plan is ended ("Karman Cohort, deposit"). */
  piDescription: null as string | null,
  alert: vi.fn(async () => {}),
};

/** Rows of a table, filtered by the eq/in/is calls made on it. */
export function table(name: string) {
  const source = (): Record<string, unknown>[] =>
    ({
      subscriptions: m.subs,
      plan_grants: m.grants,
      cohort_deposits: m.deposits,
      cohort_members: m.members,
      seat_reservations: m.seats,
      users: m.users,
      webhook_events: m.events,
      private_hour_purchases: m.hours,
    })[name] as Record<string, unknown>[];
  const where: ((r: Record<string, unknown>) => boolean)[] = [];
  let update: Record<string, unknown> | null = null;
  const rows = () => source().filter((r) => where.every((w) => w(r)));
  const q = {
    select: () => q,
    eq: (col: string, v: unknown) => {
      where.push((r) => r[col] === v);
      return q;
    },
    in: (col: string, vs: unknown[]) => {
      where.push((r) => vs.includes(r[col]));
      return q;
    },
    is: (col: string, v: unknown) => {
      where.push((r) => (r[col] ?? null) === v);
      return q;
    },
    gte: (col: string, v: unknown) => {
      where.push((r) => String(r[col]) >= String(v));
      return q;
    },
    limit: () => q,
    order: () => q,
    maybeSingle: async () => ({ data: rows()[0] ?? null, error: null }),
    update: (row: Record<string, unknown>) => {
      update = row;
      return q;
    },
    insert: async (row: Record<string, unknown>) => {
      if (name === "webhook_events") {
        // unique per source and key, as in the database
        const e = row as { source: string; external_event_id: string };
        if (
          m.events.some((x) => x.source === e.source && x.external_event_id === e.external_event_id)
        )
          return { error: { code: "23505", message: "duplicate key" } };
        m.events.push(e);
      }
      return { error: null };
    },
    then: (done: (v: unknown) => unknown) => {
      if (update) {
        for (const r of rows()) {
          if ("cancel_at" in update) r.cancel_at = update.cancel_at;
          if ("opens_at" in update) r.opens_at = update.opens_at;
          if ("status" in update)
            m.updates.push({ id: String(r.stripe_subscription_id), status: String(update.status) });
        }
        return done({ error: null });
      }
      return done({ data: rows(), error: null });
    },
  };
  return q;
}

/** The modules package-rules talks to, as stand-ins over the rows above. */
export const stripeModule = () => ({
  stripe: {
    subscriptions: { retrieve: m.retrieve, cancel: m.cancel, update: m.update, list: m.list },
    checkout: { sessions: { retrieve: m.sessionRetrieve } },
    customers: { retrieve: async () => ({ metadata: { userId: m.payer } }) },
    paymentIntents: {
      retrieve: async () => ({
        description: m.piDescription,
        latest_charge: { id: "ch_1", ...m.charge },
      }),
      update: m.piUpdate,
    },
  },
});
export const alertsModule = () => ({ alertUntilSent: m.alert });
export const plansModule = () => ({
  getPlan: async () => {
    if (m.planFails) throw new Error("Synthetic plan read failure");
    return { planIds: m.planIds, ...(m.cohortOpens ? { cohortOpens: m.cohortOpens } : {}) };
  },
});
export const supabaseModule = () => ({ createAdminClient: () => ({ from: table }) });

export const STUDENT = "user_1";
/** The paid package: checkout made at second 1000. */
export const PAID = { id: "cs_paid", created: 1000, planId: "private-10", paymentIntent: "pi_1" };
export const pro = (id = "sub_pro", status = "active") => ({
  user_id: STUDENT,
  stripe_subscription_id: id,
  plan_id: "pro",
  status,
});

/** Every row and stand-in back to the start: one student with a Pro plan and a paid package. */
export function resetFake() {
  vi.clearAllMocks();
  m.piDescription = null;
  m.subs = [pro()];
  m.grants = [
    {
      user_id: STUDENT,
      plan_id: "private-10",
      source: "purchase",
      source_ref: "cs_paid",
      revoked_at: null,
    },
  ];
  m.deposits = [];
  m.cohortOpens = undefined;
  m.members = [];
  m.seats = [];
  m.users = [{ id: "uuid-1", clerk_id: STUDENT, sat_test_date: null, first_name: "Ava" }];
  m.hours = [];
  m.planFails = false;
  m.events = [];
  m.updates = [];
  m.stripeSubs = { sub_pro: { status: "active", created: 500 } };
  m.charge = { refunded: false, amount_refunded: 0, disputed: false };
  m.planIds = ["private-10", "pro"];
  m.listed = [];
  m.list.mockImplementation(() => ({ autoPagingToArray: async () => m.listed }));
  m.sessionRetrieve.mockImplementation(async (id: string) => ({
    id,
    created: 1000,
    payment_intent: "pi_1",
  }));
  m.retrieve.mockImplementation(async (id: string) => {
    const s = m.stripeSubs[id];
    if (!s)
      throw Object.assign(new Error(`No such subscription: '${id}'`), { code: "resource_missing" });
    return { id, ...s };
  });
  m.update.mockImplementation(async (id: string, p: Record<string, unknown>) => {
    const s = m.stripeSubs[id]!;
    if ("cancel_at" in p) s.cancel_at = p.cancel_at === "" ? null : (p.cancel_at as number);
    s.metadata = { ...s.metadata, ...(p.metadata as Record<string, string> | undefined) };
    return { id, ...s };
  });
  m.cancel.mockImplementation(async (id: string) => {
    m.stripeSubs[id] = { ...m.stripeSubs[id]!, status: "canceled" };
    return { id, status: "canceled" };
  });
}
