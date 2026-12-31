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
  return {
    local,
    sessions,
    mails,
    alerts,
    back: new Set<string>(),
    made: 0,
    once: new Map<unknown, unknown>(),
    /** How many of the next writes of a grant fail. */
    grantFails: 0,
    /** Subscriptions ended in Stripe. */
    ended: [] as string[],
    /** When a subscription or a charge began, by its id (seconds). */
    began: new Map<string, number>(),
    /** Payments of which a part went back. */
    partly: new Set<string>(),
    /** Sign-ins deleted at Clerk, and accounts whose address nobody verified. */
    closed: new Set<string>(),
    unproven: new Set<string>(),
  };
});
vi.mock("server-only", () => ({}));
vi.mock("@clerk/nextjs/server", async () => ({
  currentUser: async () => null,
  ...(await import("./orders.live.clerk")).clerkStandIn(m),
}));
vi.mock("@/lib/plans", async (real) => {
  const all = await real<typeof import("@/lib/plans")>();
  return {
    ...all,
    recordPurchaseGrant: async (g: Parameters<typeof all.recordPurchaseGrant>[0]) => {
      if (m.grantFails > 0 && m.grantFails--) throw new Error("the database did not answer");
      return all.recordPurchaseGrant(g);
    },
  };
});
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
vi.mock("@/lib/integrations/stripe/client", async () =>
  (await import("./orders.live.kit")).stripeStandIn(m)
);

import { bookCall, callByKey, callOfUser, changeCall, takenTimes } from "@/lib/calls/store";
import { callTimes, centralSlot } from "@/lib/calls/times";
import { centralDay } from "@/lib/dates/test-day";
import { aboutOrder, orderRefunded } from "./about";
import { accountTests } from "./orders.live.accounts";
import { as, connect, grants, hoursOf, link, pro, user, wipe } from "./orders.live.kit";
import { finishJoins, hoursForNewAccount, joinHours } from "./join";
import { nextStep, parentWait, studentWait } from "./wait";
import { orderPayment, readyToPay, settleOrder } from "./pay";
import {
  linkPath,
  joinPath,
  orderById,
  orderByLink,
  orders,
  saveStudents,
  siteOrder,
  studentByLink,
  type Order,
} from "./store";

const pay = (id: string) => {
  const s = m.sessions.get(id)!;
  Object.assign(s, { status: "complete", payment_status: "paid", payment_intent: `pi_${id}` });
  return s as never;
};
describe.skipIf(!m.local)("against a real database", () => {
  beforeEach(async () => {
    m.sessions.clear();
    m.once.clear();
    for (const kept of [m.back, m.began, m.partly, m.closed, m.unproven]) kept.clear();
    m.mails.length = m.alerts.length = m.ended.length = m.grantFails = 0;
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
    // Leo has an account and no tie to Dana's: he is asked, as Maya is
    expect(await grants()).toEqual([]);
    expect(m.mails.map((x) => x.to).sort()).toEqual([
      "dana@example.com",
      "leo@example.com",
      "maya@example.com",
    ]);
    const paid = (await orderById(o.id))!;
    expect(await joinHours(paid, paid.students[1], leo)).toBe("joined");
    expect(await grants()).toMatchObject([
      { user_id: "leo", plan_id: "private-20", hours: 15, paid_cents: 179550 },
    ]);
    expect(await hoursOf(leo)).toBe(15);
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
    expect((await parentWait(as(dana), null)).wait).toBeNull();
    await orderPayment(o);
    const maya = { self: false, name: "Maya Carter", email: "maya@example.com" };
    await readyToPay(o.id, maya, "(512) 555-0142");
    await settleOrder(pay((await orderById(o.id))!.checkout_id!));
    const mia = { id: "00000000-0000-4000-8000-000000000001", email: "mia@example.com" };
    expect(await nextStep({ student: mia, buyer: dana, own: false })).toMatchObject({
      path: "/call?paid=1",
    });
    // paid, no call yet: the parent is asked, and Maya's hours still wait for her
    const before = await parentWait(as(dana), null);
    expect(before.wait).toEqual({ pick: true, line: null, mine: false });
    expect(before.unjoined.map((x) => x.id)).toEqual([o.id]);

    const kid = await user("maya_new", "student", "Maya");
    const done = (await orderById(o.id))!;
    await joinHours(done, done.students[0], kid);
    // nobody asks the student to pick their parent's call
    expect(await studentWait(as(kid))).toEqual({ pick: false, line: null, mine: false });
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
    const theirs = (await parentWait(as(dana), null)).wait!;
    expect(theirs).toMatchObject({ pick: false, mine: true });
    expect(theirs.line).toMatch(
      /^We'll shoot you a quick call on \w+day,\s\w+\s\d+, at \d+(:\d\d)?\s[AP]M\.$/
    );
    expect(await nextStep({ student: kid, buyer: dana, own: false })).toEqual({
      next: theirs.line,
      button: "Move or cancel",
      path: "/call?c=mine",
    });
    const hers = await studentWait(as(kid));
    expect(hers).toMatchObject({ pick: false, mine: false });
    expect(hers.line).toBe(theirs.line!.replace("shoot you", "shoot your parent"));
    // moved and cancelled from the portal, by the account it belongs to and no other
    expect(await changeCall({ userId: kid.id, emails: [kid.email] }, null)).toBe("gone");
    expect(await changeCall({ userId: dana.id, emails: [] }, null)).toMatchObject({ at });
    expect((await parentWait(as(dana), null)).wait).toMatchObject({ pick: true });
    // a tutor ends it
    const tutor = await user("tutor", "tutor", "Elena");
    await orders()
      .from("tutor_assignments")
      .insert({ tutor_user_id: tutor.id, student_user_id: kid.id })
      .throwOnError();
    expect((await parentWait(as(dana), null)).wait).toBeNull();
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
    const { wait } = await parentWait(as(dana), null);
    expect(wait).toMatchObject({ pick: false, mine: false });
    expect(wait!.line).toMatch(/^Maya and Leo's first session is on .*\s[AP]M\.$/);
  });

  const PHONE = "(512) 555-0142";
  const to = (email: string) => m.mails.filter((x) => x.to === email).length;
  /** Opens a link's page and pays it. */
  const payLink = async (o: Order) => {
    const page = await orderPayment((await orderById(o.id))!);
    const paid = pay((await orderById(o.id))!.checkout_id!);
    await settleOrder(paid);
    return { page, order: (await orderById(o.id))! };
  };

  it("a payment whose hours could not be written is finished by the next try, and everybody is told once", async () => {
    const dana = await user("dana", "parent");
    const leo = await user("leo", "student", "Leo");
    await connect(dana, leo);
    const o = await link();
    await orderPayment(o);
    const paid = pay((await orderById(o.id))!.checkout_id!);
    m.grantFails = 1;
    await expect(settleOrder(paid)).rejects.toThrow("did not answer");
    expect((await orderById(o.id))!.students[1]).toMatchObject({
      user_id: leo.id,
      joined_at: null,
    });
    expect(await grants()).toEqual([]);
    expect(m.mails).toEqual([]);
    expect(await settleOrder(paid)).toBe("paid");
    expect(await hoursOf(leo)).toBe(15);
    expect((await orderById(o.id))!.students[1].joined_at).not.toBeNull();
    expect(await settleOrder(paid)).toBe("paid");
    // the parent hears it, Maya is invited, and Leo, connected to his parent, has his hours already
    expect(m.mails.map((x) => x.to).sort()).toEqual(["dana@example.com", "maya@example.com"]);
    expect(await grants()).toHaveLength(1);
  });

  it("a new account whose hours could not be written gets them within the hour", async () => {
    const { order } = await payLink(await link());
    const maya = await user("maya", "student", "Maya");
    m.grantFails = 1;
    await hoursForNewAccount("Maya@example.com", maya);
    expect(await grants()).toEqual([]);
    expect(await finishJoins()).toBe(1);
    expect(await hoursOf(maya)).toBe(15);
    expect(await finishJoins()).toBe(0);
    // Leo's wait for Leo
    expect((await orderById(order.id))!.students[1]).toMatchObject({
      user_id: null,
      joined_at: null,
    });
  });

  it("a student's own Pro ends only once they were told, each student's on one payment", async () => {
    const [maya, leo] = [
      await user("maya", "student", "Maya"),
      await user("leo", "student", "Leo"),
    ];
    await pro(maya);
    await pro(leo);
    await connect(await user("dana", "parent"), leo);
    const { page, order } = await payLink(await link());
    // the page said both before it was paid
    const ends = page.state === "open" ? page.ends : null;
    expect(ends).toContain("Leo's Pro plan ends once this is paid");
    expect(ends).toContain(
      "Maya's Pro plan ends once Maya takes these hours, and we ask Maya first"
    );
    expect(m.ended).toEqual(["sub_leo"]);
    expect(await joinHours(order, order.students[0], maya)).toBe("ends");
    expect((await orderById(order.id))!.students[0].user_id).toBeNull();
    expect(m.ended).toEqual(["sub_leo"]);
    expect(await joinHours(order, order.students[0], maya, { told: "now" })).toBe("joined");
    expect(m.ended).toEqual(["sub_leo", "sub_maya"]);
  });

  it("on the site a student with an account is invited, and a connected one with Pro is asked too", async () => {
    const dana = await user("dana", "parent");
    const payer = { id: dana.id, email: dana.email, name: "Dana Carter", phone: null };
    const buyFor = async (name: string) => {
      const o = await siteOrder(payer, "private-10");
      await orderPayment(o);
      const who = { self: false, name, email: `${name.toLowerCase()}@example.com` };
      expect(await readyToPay(o.id, who, PHONE)).toEqual({ ok: true });
      await settleOrder(pay((await orderById(o.id))!.checkout_id!));
    };
    await user("maya", "student", "Maya");
    await buyFor("Maya");
    expect(await grants()).toEqual([]);
    expect(to("maya@example.com")).toBe(1);
    const leo = await user("leo", "student", "Leo");
    await connect(dana, leo);
    await pro(leo);
    await buyFor("Leo");
    expect(await grants()).toEqual([]);
    expect(m.ended).toEqual([]);
    expect(to("leo@example.com")).toBe(1);
    // connected, and nothing ends by it: at once
    const ana = await user("ana", "student", "Ana");
    await connect(dana, ana);
    await buyFor("Ana");
    expect(await hoursOf(ana)).toBe(10);
    expect(to("ana@example.com")).toBe(0);
  });

  it("an email that can't take the hours is refused in the same words, whoever has it", async () => {
    const dana = await user("dana", "parent");
    const o = await siteOrder(
      { id: dana.id, email: dana.email, name: "Dana Carter", phone: null },
      "private-10"
    );
    await user("tutor", "tutor");
    const late = await user("late", "student");
    await orders().from("users").update({ sat_test_date: "2020-03-07" }).eq("id", late.id);
    for (const email of ["tutor@example.com", "late@example.com"])
      expect(await readyToPay(o.id, { self: false, name: "Maya", email }, PHONE)).toEqual({
        ok: false,
        why: "cant-add",
      });
  });

  it("an unpaid link leaves the number it was made with; one with none takes the payer's", async () => {
    const o = await link();
    expect(await readyToPay(o.id, null, "(512) 555-0199")).toEqual({ ok: true });
    expect((await orderById(o.id))!.payer_phone).toBe("+15125550142");
    const bare = await link({ payer: { name: "Sam Lee", email: "sam@example.com", phone: null } });
    await readyToPay(bare.id, null, "(512) 555-0199");
    expect((await orderById(bare.id))!.payer_phone).toBe("+15125550199");
  });

  it("an order from before a price changed, or refunded before it settled, never stands in the way", async () => {
    const dana = await user("dana", "parent");
    const buy = () =>
      siteOrder({ id: dana.id, email: dana.email, name: "Dana", phone: null }, "private-10");
    const old = await buy();
    await orders().from("private_orders").update({ amount_cents: 100 }).eq("id", old.id);
    expect(await orderPayment((await orderById(old.id))!)).toEqual({ state: "over" });
    const fresh = await buy();
    expect(fresh.id).not.toBe(old.id);
    await orderPayment(fresh);
    const id = (await orderById(fresh.id))!.checkout_id!;
    const paid = pay(id);
    m.back.add(`pi_${id}`);
    expect(await settleOrder(paid)).toBe("returned");
    expect(await orderPayment((await orderById(fresh.id))!)).toEqual({ state: "over" });
    expect((await buy()).id).not.toBe(fresh.id);
  });

  it("names nobody else once it is paid, and hours given to an account since deleted are nobody's", async () => {
    const { order } = await payLink(await link());
    expect(await saveStudents(order.id, [{ name: "Eve", email: "eve@example.com" }], 30)).toBe(
      false
    );
    expect((await orderById(order.id))!.students.map((s) => s.name)).toEqual([
      "Maya Carter",
      "Leo Carter",
    ]);
    const maya = await user("maya", "student");
    expect(await joinHours(order, order.students[0], maya)).toBe("joined");
    await orders().from("plan_grants").delete().eq("user_id", "maya").throwOnError();
    await orders().from("users").delete().eq("id", maya.id).throwOnError();
    const now = (await orderById(order.id))!;
    expect(now.students[0]).toMatchObject({ user_id: null });
    expect(await joinHours(now, now.students[0], await user("eve", "student"))).toBe("taken");
  });

  it("a refund or dispute alert names the payer, every student and their sessions", async () => {
    const { order } = await payLink(await link());
    const maya = await user("maya", "student", "Maya");
    await joinHours(order, order.students[0], maya);
    const tutor = await user("tutor", "tutor");
    await orders()
      .from("bookings")
      .insert({
        student_id: maya.id,
        tutor_id: tutor.id,
        plan_tier: "private",
        status: "scheduled",
        scheduled_start: "2099-01-05T18:00:00Z",
        scheduled_end: "2099-01-05T19:00:00Z",
      })
      .throwOnError();
    const about = (await aboutOrder(order.id))!;
    expect(about.buyer).toMatchObject({ name: "Dana Carter", email: "dana@example.com" });
    expect(about.students).toEqual([
      "Student: Maya Carter, maya@example.com, 15 hours",
      "Student: Leo Carter, leo@example.com, 15 hours, not taken yet",
    ]);
    expect(about.accounts).toEqual(["maya"]);
    expect(await about.booked()).toEqual([expect.stringMatching(/^Maya: Monday, January 5/)]);
    // only the payment that paid it takes it back
    await orderRefunded(order.id, "cs_another");
    expect((await orderById(order.id))!.refunded_at).toBeNull();
    await orderRefunded(order.id, order.paid_checkout!);
    expect((await orderById(order.id))!.refunded_at).not.toBeNull();
    expect((await parentWait(as(await user("dana", "parent")), null)).unjoined).toEqual([]);
    await orders().from("bookings").delete().eq("student_id", maya.id).throwOnError();
  });

  it("a call is the signed-in person's to move; anybody else is sent to the link in their email", async () => {
    const times = callTimes(centralDay());
    const dana = {
      name: "Dana Carter",
      email: "dana@example.com",
      phone: PHONE,
      zone: "America/New_York",
      plan: null,
      by: null,
    };
    const first = await bookCall(dana, times[50]);
    if (typeof first === "string") throw new Error(first);
    expect(await bookCall(dana, times[60])).toBe("held");
    expect(await callByKey(first.key)).toMatchObject({ at: times[50] });
    // another phone under the same email is a second call, and never a third
    expect(await bookCall({ ...dana, phone: "(512) 555-0143" }, times[60])).toMatchObject({
      moved: false,
    });
    expect(await bookCall({ ...dana, phone: "(512) 555-0144" }, times[70])).toBe("held");
    // signed in with that email proved, it is found and moved, and the old link opens nothing
    const me = await user("dana", "parent");
    const by = { userId: me.id, emails: [me.email] };
    expect(await callOfUser(by)).toMatchObject({ at: times[50] });
    expect(await callOfUser({ userId: me.id, emails: [] })).toBeNull();
    expect(await bookCall({ ...dana, by }, times[80])).toMatchObject({ moved: true });
    expect(await callByKey(first.key)).toBeNull();
    // one of two canceled: the request the founder reads is the one still ahead
    expect(await changeCall(by, null)).toMatchObject({ at: times[60] });
    const { data } = await orders().from("marketing_leads").select("details").single();
    expect(data!.details).toMatchObject({ slot: centralSlot(times[80]) });
    expect(data!.details).not.toHaveProperty("canceled");
  });

  it("a time asked for on the old form is taken, whatever else stands in those requests", async () => {
    const times = callTimes(centralDay());
    const at = times[100];
    const lead = (n: number, details: unknown) => ({
      email: `old${n}@example.com`,
      source: "private",
      name: "Old",
      details,
    });
    await orders()
      .from("marketing_leads")
      .insert([
        lead(1, { slot: centralSlot(at), phone: PHONE }),
        lead(2, { slot: "2999-01-01 whenever" }),
        lead(3, { slot: 7 }),
        lead(4, {}),
        lead(5, { slot: "2020-01-01 4:00 pm" }),
        lead(6, { slot: centralSlot(times[140]), canceled: "yes" }),
        { ...lead(7, { slot: centralSlot(times[150]) }), source: "cohort-old" },
      ])
      .throwOnError();
    expect(await takenTimes()).toEqual([at]);
    const sam = { name: "Sam", phone: PHONE, zone: "", plan: null, by: null };
    expect(await bookCall({ ...sam, email: "sam@example.com" }, times[101])).toBe("taken");
    const own = await bookCall({ ...sam, email: "old1@example.com" }, times[101]);
    expect(own).toMatchObject({ call: { at: times[101] } });
    // it has a call of its own now, and that is the one that counts
    expect(await takenTimes()).toEqual([times[101]]);
    const other = await bookCall({ ...sam, email: "sam@example.com" }, times[120]);
    if (typeof other === "string") throw new Error(other);
    await orders()
      .from("marketing_leads")
      .insert(lead(8, { slot: centralSlot(times[130]) }))
      .throwOnError();
    expect(await changeCall(other.key, times[130])).toBe("taken");
  });

  accountTests(m, pay);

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
