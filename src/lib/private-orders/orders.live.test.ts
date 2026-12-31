// Private orders and free calls against a real Supabase data service (PostgREST over every migration), with
// Stripe, email and Clerk played by stand-ins. Made-up people. Skipped without a LOCAL database:
//   LOCAL_REST_URL=http://127.0.0.1:54321 LOCAL_REST_KEY=<its service key> npx vitest run orders.live
import { beforeEach, describe, expect, it, vi } from "vitest";

const m = vi.hoisted(() => {
  const url = process.env.LOCAL_REST_URL ?? "";
  // never a real project: only this computer's own
  const local = /^http:\/\/(127\.0\.0\.1|localhost):\d+$/.test(url);
  if (local) {
    process.env.NEXT_PUBLIC_SUPABASE_URL = url;
    process.env.SUPABASE_SERVICE_ROLE_KEY = process.env.LOCAL_REST_KEY;
  }
  process.env.CRON_SECRET = "a-test-secret";
  process.env.NEXT_PUBLIC_APP_URL = "https://karmanprep.com";
  type S = Record<string, unknown> & { id: string; status: string };
  const sessions = new Map<string, S>();
  const mails: { to: string; subject: string; text: string }[] = [];
  const alerts: { key: string; text: { subject: string; lines: string[] } }[] = [];
  return { local, sessions, mails, alerts, back: new Set<string>(), made: 0, once: new Map() };
});
vi.mock("server-only", () => ({}));
vi.mock("@clerk/nextjs/server", () => ({ currentUser: async () => null }));
vi.mock("@/lib/analytics/server", () => ({ trackServer: async () => {} }));
vi.mock("@/lib/mail/send", () => ({
  sendMail: async (to: string, mail: { subject: string }) =>
    m.mails.push({ to, subject: mail.subject, text: JSON.stringify(mail) }) > 0,
}));
vi.mock("@/lib/billing/alerts", () => {
  const say = async (key: string, _kind: string, text: { subject: string; lines: string[] }) => {
    if (!m.alerts.some((a) => a.key === key)) m.alerts.push({ key, text });
  };
  return { alertOnce: say, alertUntilSent: say, buyerOf: async () => ({}) };
});
vi.mock("@/lib/billing/given-back", () => ({
  moneyWentBack: async (p: string | { id: string }) => m.back.has(typeof p === "string" ? p : p.id),
  alertGivenBack: async () => {},
}));
vi.mock("@/lib/integrations/stripe/client", () => ({
  getOrCreateCustomer: async (clerk: string) => ({ id: `cus_${clerk}` }),
  createOrderCheckout: async (o: Record<string, unknown>) => {
    const made = m.once.get(o.once);
    if (made) return made;
    const id = `cs_test_order${String(++m.made).padStart(8, "0")}`;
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
    subscriptions: { list: () => ({ autoPagingToArray: async () => [] }) },
    paymentIntents: { retrieve: async (id: string) => ({ id, latest_charge: null }) },
    checkout: {
      sessions: {
        retrieve: async (id: string) => m.sessions.get(id),
        expire: async (id: string) => void (m.sessions.get(id)!.status = "expired"),
      },
    },
  },
}));

import { bookCall, callByKey, changeCall, takenTimes } from "@/lib/calls/store";
import { callTimes } from "@/lib/calls/times";
import { loadStudentBookings } from "@/lib/bookings/state";
import { centralDay } from "@/lib/dates/test-day";
import { joinHours } from "./join";
import { nextStep, parentWait, studentWait } from "./wait";
import { orderPayment, readyToPay, settleOrder } from "./pay";
import {
  linkPath,
  makeLink,
  joinPath,
  orderById,
  orderByLink,
  orders,
  siteOrder,
  studentByLink,
  type Order,
} from "./store";

const wipe = async () => {
  const db = orders();
  const all = "00000000-0000-0000-0000-000000000000";
  for (const t of [
    "private_calls",
    "private_order_students",
    "private_orders",
    "plan_grants",
    "tutor_assignments",
    "parent_invites",
    "marketing_leads",
    "users",
  ])
    await db.from(t).delete().neq("id", all).throwOnError();
};
const user = async (clerk_id: string, role: string, first = "Dana") => {
  const { data } = await orders()
    .from("users")
    .insert({
      clerk_id,
      role,
      email: `${clerk_id}@example.com`,
      first_name: first,
      last_name: "Carter",
    })
    .select("id, clerk_id, role, email")
    .single()
    .throwOnError();
  return data as { id: string; clerk_id: string; role: string; email: string };
};
const pay = (id: string) => {
  const s = m.sessions.get(id)!;
  Object.assign(s, { status: "complete", payment_status: "paid", payment_intent: `pi_${id}` });
  return s as never;
};
const grants = async () =>
  ((
    await orders()
      .from("plan_grants")
      .select("user_id, plan_id, hours, paid_cents, revoked_at")
      .order("user_id")
      .throwOnError()
  ).data ?? []) as Record<string, unknown>[];
const hoursOf = async (u: { id: string; clerk_id: string }) =>
  (
    await loadStudentBookings(
      orders(),
      { studentUuid: u.id, clerkId: u.clerk_id, pack: "private-10" },
      Date.now() + 1000,
      { strict: true, grantsOnly: true }
    )
  ).hours.total;
const link = (over: Partial<Parameters<typeof makeLink>[0]> = {}) =>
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

describe.skipIf(!m.local)("against a real database", () => {
  beforeEach(async () => {
    m.sessions.clear();
    m.once.clear();
    m.back.clear();
    m.mails.length = m.alerts.length = 0;
    await wipe();
  });

  it("a parent buys for a student with no account; the hours wait, then join the account they make", async () => {
    const dana = await user("dana", "parent");
    const o = await siteOrder(
      { id: dana.id, email: dana.email, name: "Dana Carter", phone: null },
      "private-20"
    );
    // the same tab opened twice is the same order and the same two checkouts
    expect(
      (
        await siteOrder(
          { id: dana.id, email: dana.email, name: "Dana Carter", phone: null },
          "private-20"
        )
      ).id
    ).toBe(o.id);
    const [a, b] = await Promise.all([orderPayment(o), orderPayment(o)]);
    expect(a).toMatchObject({ state: "open" });
    expect(b).toEqual(a);
    expect(m.sessions.size).toBe(2);

    const maya = { self: false, name: "Maya Carter", email: "maya@example.com" };
    const PHONE = "(512) 555-0142";
    expect(await readyToPay(o.id, null, PHONE)).toEqual({ ok: false, why: "again" });
    expect(await readyToPay(o.id, { ...maya, name: "" }, PHONE)).toEqual({
      ok: false,
      why: "name",
    });
    expect(await readyToPay(o.id, { ...maya, email: "x" }, PHONE)).toEqual({
      ok: false,
      why: "email",
    });
    expect(await readyToPay(o.id, { ...maya, email: dana.email }, PHONE)).toEqual({
      ok: false,
      why: "own-email",
    });
    expect(await readyToPay(o.id, maya, PHONE)).toEqual({ ok: true });

    const now = (await orderById(o.id))!;
    const paid = pay(now.checkout_id!);
    // Stripe's message and the page at one moment
    expect(await Promise.all([settleOrder(paid), settleOrder(paid)])).toEqual(["paid", "paid"]);
    expect(m.sessions.get(now.tap_id!)!.status).toBe("expired");
    expect(m.mails.filter((x) => x.to === "maya@example.com")).toHaveLength(1);
    expect(m.mails.filter((x) => x.to === dana.email)).toHaveLength(1);
    expect(m.alerts.map((x) => x.key)).toEqual([`sale:${now.checkout_id}`]);
    expect(await grants()).toEqual([]);
    expect(await readyToPay(o.id, maya, PHONE)).toEqual({ ok: false, why: "again" });

    const kid = await user("maya_new", "student", "Maya");
    const done = (await orderById(o.id))!;
    const found = (await studentByLink(joinPath(done.students[0]).split("/").at(-1)!))!;
    expect(await joinHours(found.order, found.student, dana)).toBe("not-a-student");
    expect(await joinHours(found.order, found.student, kid)).toBe("joined");
    expect(await hoursOf(kid)).toBe(20);
    expect(await grants()).toMatchObject([
      { user_id: "maya_new", plan_id: "private-20", hours: 20, paid_cents: 249500 },
    ]);
    // the parent is asked for, not connected
    const { data: asked } = await orders()
      .from("parent_invites")
      .select("claimed_by_user_id, accepted_at");
    expect(asked).toEqual([{ claimed_by_user_id: dana.id, accepted_at: null }]);
    // nobody else can take them with the same link
    const again = (await studentByLink(joinPath(done.students[0]).split("/").at(-1)!))!;
    expect(await joinHours(again.order, again.student, await user("other", "student"))).toBe(
      "taken"
    );
  });

  it("a student buys for themselves and has the hours at once", async () => {
    const sam = await user("sam", "student", "Sam");
    const o = await siteOrder(
      { id: sam.id, email: sam.email, name: "Sam Lee", phone: null },
      "private-10"
    );
    await orderPayment(o);
    expect(await readyToPay(o.id, { self: true, name: "", email: "" }, "(512) 555-0142")).toEqual({
      ok: true,
    });
    await settleOrder(pay((await orderById(o.id))!.checkout_id!));
    expect(await hoursOf(sam)).toBe(10);
    const { data } = await orders().from("users").select("phone, role").eq("id", sam.id).single();
    expect(data).toEqual({ phone: "+15125550142", role: "student" });
  });

  it("the founder's link: his price from the packages, two students, one with an account already", async () => {
    const leo = await user("leo", "student", "Leo");
    const o = await link();
    expect(o).toMatchObject({
      hours: 30,
      list_cents: 399000,
      amount_cents: 359100,
      family: "Carter",
      payer_email: "dana@example.com",
    });
    expect((await orderByLink(linkPath(o).split("/").at(-1)!))?.id).toBe(o.id);
    expect(await orderByLink("A".repeat(44))).toBeNull();
    expect(await orderPayment(o)).toMatchObject({ state: "open" });
    const open = (await orderById(o.id))!;
    expect(m.sessions.get(open.checkout_id!)!.asked).toMatchObject({
      cents: 359100,
      spec: null,
      pack: "private-20",
    });
    // the buttons' checkout pays; then a second card on the other one, at the same moment
    await settleOrder(pay(open.tap_id!));
    m.sessions.get(open.checkout_id!)!.status = "open";
    expect(await settleOrder(pay(open.checkout_id!))).toBe("twice");
    expect(m.alerts.at(-1)!.text.subject).toContain("refund one");
    expect(await grants()).toMatchObject([
      { user_id: "leo", plan_id: "private-20", hours: 15, paid_cents: 179550 },
    ]);
    expect(await hoursOf(leo)).toBe(15);
    expect(m.mails.map((x) => x.to).sort()).toEqual(["dana@example.com", "maya@example.com"]);
    expect(await orderPayment((await orderById(o.id))!)).toEqual({ state: "paid" });
  });

  it("a link stops after its days, or when he turns it off, and a refunded one gives nothing more", async () => {
    const old = await link();
    const late = { ...old, expires_at: new Date(Date.now() - 1000).toISOString() };
    expect(await orderPayment(late)).toEqual({ state: "over" });
    await orders()
      .from("private_orders")
      .update({ canceled_at: new Date().toISOString() })
      .eq("id", old.id);
    expect(await orderPayment((await orderById(old.id))!)).toEqual({ state: "over" });
    expect(await readyToPay(old.id, null, "")).toEqual({ ok: false, why: "again" });

    const o = await link({ off: null, hours: 50 });
    expect(o.amount_cents).toBe(648500);
    await orderPayment(o);
    const paidBy = (await orderById(o.id))!.checkout_id!;
    await settleOrder(pay(paidBy));
    m.back.add(`pi_${paidBy}`);
    const done = (await orderById(o.id))!;
    expect(await joinHours(done, done.students[0], await user("maya_late", "student"))).toBe(
      "unpaid"
    );
    expect(await grants()).toEqual([]);
  });

  it("books a call, refuses the same time to another family, moves it and cancels it", async () => {
    const times = callTimes(centralDay());
    const [at, later] = [times[50], times[90]];
    const dana = {
      name: "Dana Carter",
      email: "dana@example.com",
      phone: "(512) 555-0142",
      zone: "America/New_York",
      plan: null,
      by: null,
    };
    const made = await bookCall(dana, at);
    if (typeof made === "string") throw new Error(made);
    expect(await bookCall({ ...dana, email: "sam@example.com", phone: "(512) 555-0143" }, at)).toBe(
      "taken"
    );
    // asked again by somebody not signed in: the call that is there stays as it is
    expect(await bookCall(dana, later)).toBe("held");
    expect(await takenTimes()).toEqual([at]);
    expect(await callByKey(made.key)).toMatchObject({ at, zone: "America/New_York" });
    expect(await changeCall(made.key, later)).toMatchObject({ at: later });
    expect(await changeCall(made.key, null)).toMatchObject({ at: later });
    expect(await changeCall(made.key, at)).toBe("gone");
    expect(await takenTimes()).toEqual([]);
    const none = await bookCall({ ...dana, zone: "not/a-zone" }, at);
    expect(none).toMatchObject({ call: { zone: "" } });
  });

  it("both portals say when the call is until there is a tutor", async () => {
    const dana = await user("dana", "parent");
    const o = await siteOrder(
      { id: dana.id, email: dana.email, name: "Dana Carter", phone: null },
      "private-20"
    );
    expect((await parentWait(dana, null)).wait).toBeNull();
    await orderPayment(o);
    const maya = { self: false, name: "Maya Carter", email: "maya@example.com" };
    await readyToPay(o.id, maya, "(512) 555-0142");
    await settleOrder(pay((await orderById(o.id))!.checkout_id!));
    const mia = { id: "00000000-0000-4000-8000-000000000001", email: "mia@example.com" };
    expect(await nextStep({ student: mia, buyer: dana, own: false })).toMatchObject({
      path: "/call?paid=1",
    });
    // paid, no call yet: the parent is asked, and Maya's hours still wait for her
    const before = await parentWait(dana, null);
    expect(before.wait).toEqual({ pick: true, line: null, mine: false });
    expect(before.unjoined.map((x) => x.id)).toEqual([o.id]);

    const kid = await user("maya_new", "student", "Maya");
    const done = (await orderById(o.id))!;
    await joinHours(done, done.students[0], kid);
    // nobody asks the student to pick their parent's call
    expect(await studentWait(kid)).toEqual({ pick: false, line: null, mine: false });
    const at = callTimes(centralDay())[60];
    const made = await bookCall(
      {
        name: "Dana Carter",
        email: "dana@example.com",
        phone: "(512) 555-0142",
        zone: "America/New_York",
        plan: "Private 20",
        by: { userId: dana.id, emails: [dana.email] },
      },
      at
    );
    if (typeof made === "string") throw new Error(made);
    const theirs = (await parentWait(dana, null)).wait!;
    expect(theirs).toMatchObject({ pick: false, mine: true });
    expect(theirs.line).toMatch(
      /^We'll shoot you a quick call on \w+day,\s\w+\s\d+, at \d+(:\d\d)?\s[AP]M\.$/
    );
    expect(await nextStep({ student: kid, buyer: dana, own: false })).toEqual({
      next: theirs.line,
      button: "Move or cancel",
      path: "/call?c=mine",
    });
    const hers = await studentWait(kid);
    expect(hers).toMatchObject({ pick: false, mine: false });
    expect(hers.line).toBe(theirs.line!.replace("shoot you", "shoot your parent"));
    // moved and cancelled from the portal, by the account it belongs to and no other
    expect(await changeCall({ userId: kid.id, emails: [kid.email] }, null)).toBe("gone");
    expect(await changeCall({ userId: dana.id, emails: [dana.email] }, null)).toMatchObject({ at });
    expect((await parentWait(dana, null)).wait).toMatchObject({ pick: true });
    // a tutor ends it
    const tutor = await user("tutor", "tutor", "Elena");
    await orders()
      .from("tutor_assignments")
      .insert({ tutor_user_id: tutor.id, student_user_id: kid.id })
      .throwOnError();
    expect((await parentWait(dana, null)).wait).toBeNull();
  });

  it("a family from his link reads the first session he typed", async () => {
    const first = Date.now() + 5 * 864e5;
    const o = await link({ firstSession: first });
    await orderPayment(o);
    expect(await readyToPay(o.id, null, "(512) 555-0142", "America/New_York")).toEqual({
      ok: true,
    });
    await settleOrder(pay((await orderById(o.id))!.checkout_id!));
    const dana = await user("dana", "parent");
    const { wait } = await parentWait(dana, null);
    expect(wait).toMatchObject({ pick: false, mine: false });
    expect(wait!.line).toMatch(/^Maya and Leo's first session is on .*\s[AP]M\.$/);
  });

  it("the founder's alert of a sale is sent once, and marked sent", async () => {
    const real =
      await vi.importActual<typeof import("@/lib/billing/alerts")>("@/lib/billing/alerts");
    const key = `sale:live-${Date.now()}`;
    await real.alertUntilSent(key, "sale", { subject: "SALE", lines: ["made up"] });
    const { data } = await orders()
      .from("webhook_events")
      .select("processed")
      .eq("external_event_id", key)
      .single();
    expect(data).toEqual({ processed: true });
    await real.alertUntilSent(key, "sale", { subject: "SALE", lines: ["made up"] });
  });
});
