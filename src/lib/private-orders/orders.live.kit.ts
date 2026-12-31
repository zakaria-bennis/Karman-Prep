// What orders.live.test.ts stands on: Stripe played from memory, and made-up people written to a LOCAL database.
import { loadStudentBookings } from "@/lib/bookings/state";
import { makeLink, orders, type Order } from "./store";

export interface Played {
  sessions: Map<string, Record<string, unknown> & { id: string; status: string }>;
  once: Map<unknown, unknown>;
  made: number;
  /** Subscriptions ended in Stripe. */
  ended: string[];
  began: Map<string, number>;
  partly: Set<string>;
  closed: Set<string>;
  unproven: Set<string>;
  /** How many of the next writes of a grant fail. */
  grantFails: number;
}
export interface Alerts {
  alerts: { key: string; text: { subject: string; lines: string[] } }[];
  mails: { to: string }[];
}
/** Somebody reading a page of theirs, with their address proved. */
export const as = (u: { id: string; email: string }) => ({ id: u.id, emails: [u.email] });
/** In every checkout's id, as no two of Stripe's are the same: what an earlier run recorded as done stays in the database. */
const RUN = Date.now().toString(36);
/** Stripe's client: checkouts open, are read and expire; one Pro plan answers for every subscription. */
export const stripeStandIn = (m: Played) => ({
  getOrCreateCustomer: async (clerk: string) => ({ id: `cus_${clerk}` }),
  createOrderCheckout: async (o: Record<string, unknown>) => {
    const made = m.once.get(o.once);
    if (made) return made;
    const id = `cs_test_${RUN}order${String(++m.made).padStart(8, "0")}`;
    const session = {
      id,
      status: "open",
      payment_status: "unpaid",
      client_secret: `${id}_secret`,
      amount_total: o.cents,
      created: 1_800_000_000,
      payment_intent: null,
      customer: o.customerId,
      customer_details: null,
      metadata: {
        orderId: o.orderId,
        planId: o.pack,
        ...(o.buyerId ? { buyerId: o.buyerId } : {}),
      },
      asked: o,
    };
    m.sessions.set(id, session);
    m.once.set(o.once, session);
    return session;
  },
  stripe: {
    customers: { create: async () => ({ id: "cus_family" }) },
    subscriptions: {
      list: () => ({ autoPagingToArray: async () => [] }),
      retrieve: async (id: string) => ({
        id,
        status: "active",
        created: m.began.get(id) ?? 1_700_000_000,
        metadata: {},
      }),
      cancel: async (id: string) => (m.ended.push(id), { id, status: "canceled" }),
    },
    paymentIntents: {
      retrieve: async (id: string) => ({
        id,
        latest_charge: m.partly.has(id)
          ? { created: 1_800_000_000, refunded: false, amount_refunded: 100, disputed: false }
          : null,
      }),
      update: async () => ({}),
    },
    checkout: {
      sessions: {
        retrieve: async (id: string) => m.sessions.get(id),
        expire: async (id: string) => void (m.sessions.get(id)!.status = "expired"),
      },
    },
  },
});

export const wipe = async () => {
  const db = orders();
  const all = "00000000-0000-0000-0000-000000000000";
  for (const t of [
    "private_calls",
    "private_order_students",
    "private_orders",
    "plan_grants",
    "tutor_assignments",
    "subscriptions",
    "parent_student_links",
    "parent_invites",
    "marketing_leads",
    "users",
  ])
    await db
      .from(t)
      .delete()
      .neq(t === "parent_student_links" ? "parent_user_id" : "id", all)
      .throwOnError();
};
export const user = async (
  clerk_id: string,
  role: string,
  first = "Dana",
  email = `${clerk_id}@example.com`
) => {
  const { data } = await orders()
    .from("users")
    .insert({
      clerk_id,
      role,
      email,
      first_name: first,
      last_name: "Carter",
    })
    .select("id, clerk_id, role, email")
    .single()
    .throwOnError();
  return data as { id: string; clerk_id: string; role: string; email: string };
};
export const grants = async () =>
  ((
    await orders()
      .from("plan_grants")
      .select("user_id, plan_id, hours, paid_cents, revoked_at")
      .order("user_id")
      .throwOnError()
  ).data ?? []) as Record<string, unknown>[];
export const hoursOf = async (u: { id: string; clerk_id: string }) =>
  (
    await loadStudentBookings(
      orders(),
      { studentUuid: u.id, clerkId: u.clerk_id, pack: "private-10" },
      Date.now() + 1000,
      { strict: true, grantsOnly: true }
    )
  ).hours.total;
export const link = (over: Partial<Parameters<typeof makeLink>[0]> = {}) =>
  makeLink({
    payer: { name: "Dana Carter", email: "Dana@example.com", phone: "(512) 555-0142" },
    students: [
      { name: "Maya Carter", email: "maya@example.com" },
      { name: "Leo Carter", email: "leo@example.com" },
    ],
    hours: 30,
    off: { percent: 10 },
    firstSession: null,
    ...over,
  }) as Promise<Order>;

export const pro = (u: { clerk_id: string }) =>
  orders()
    .from("subscriptions")
    .insert({
      user_id: u.clerk_id,
      plan_id: "pro",
      billing_term: "month",
      status: "active",
      stripe_customer_id: `cus_${u.clerk_id}`,
      stripe_subscription_id: `sub_${u.clerk_id}`,
    })
    .throwOnError();
export const connect = (parent: { id: string }, student: { id: string }) =>
  orders()
    .from("parent_student_links")
    .insert({ parent_user_id: parent.id, student_user_id: student.id })
    .throwOnError();
