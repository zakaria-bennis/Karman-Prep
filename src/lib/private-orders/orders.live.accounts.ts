// The rest of orders.live.test.ts, which runs these inside its own describe (one database, one file at a time): what a
// student's yes ends, which account an email is, and what is found under an address.
import { expect, it } from "vitest";
import { bookCall, takenTimes } from "@/lib/calls/store";
import { callTimes, centralSlot } from "@/lib/calls/times";
import { centralDay } from "@/lib/dates/test-day";
import { finishJoins, joinHours } from "./join";
import {
  as,
  connect,
  grants,
  hoursOf,
  link,
  pro,
  user,
  type Alerts,
  type Played,
} from "./orders.live.kit";
import { accountOf, orderPayment, settleOrder } from "./pay";
import { orderById, orders, siteOrder } from "./store";
import { parentWait, studentWait } from "./wait";

const PHONE = "(512) 555-0142";
const secondsAhead = (n: number) => Math.floor(Date.now() / 1000) + n;

export function accountTests(m: Played & Alerts, pay: (id: string) => never) {
  /** The link for Maya and Leo, paid. */
  const paidLink = async () => {
    const o = await link();
    await orderPayment(o);
    const { checkout_id } = (await orderById(o.id))!;
    await settleOrder(pay(checkout_id!));
    return { id: o.id, payment: `pi_${checkout_id}`, order: (await orderById(o.id))! };
  };
  const left = () => m.alerts.filter((a) => a.key.startsWith("package-plan-left"));

  it("a student's yes ends the Pro that is there, begun after the payment or with a part refunded", async () => {
    const [maya, leo] = [await user("maya", "student"), await user("leo", "student")];
    const { order, payment } = await paidLink();
    await pro(maya);
    await pro(leo);
    // both plans began after the parent paid, and part of the payment went back since
    m.partly.add(payment);
    m.began.set("sub_maya", secondsAhead(-60)).set("sub_leo", secondsAhead(-60));
    expect(await joinHours(order, order.students[0], maya)).toBe("ends");
    expect(m.ended).toEqual([]);
    expect(await joinHours(order, order.students[0], maya, { told: "now" })).toBe("joined");
    expect(m.ended).toEqual(["sub_maya"]);
    expect(left()).toEqual([]);
    // the first try stops half way: the hourly one ends what was said yes to
    m.grantFails = 1;
    await expect(joinHours(order, order.students[1], leo, { told: "now" })).rejects.toThrow();
    expect(m.ended).toEqual(["sub_maya"]);
    expect(await finishJoins()).toBe(1);
    expect(m.ended).toEqual(["sub_maya", "sub_leo"]);
    expect(await hoursOf(leo)).toBe(15);
  });

  it("a Pro nobody was told of goes on, and the founder hears", async () => {
    const maya = await user("maya", "student");
    const { order } = await paidLink();
    m.grantFails = 1;
    await expect(joinHours(order, order.students[0], maya)).rejects.toThrow();
    // bought between the two tries
    await pro(maya);
    expect(await finishJoins()).toBe(1);
    expect(m.ended).toEqual([]);
    expect(left()).toHaveLength(1);
    expect(left()[0].text.lines[0]).toContain("were not told would end");
  });

  it("one bought after the yes goes on too", async () => {
    const maya = await user("maya", "student");
    const { order } = await paidLink();
    m.grantFails = 1;
    await expect(joinHours(order, order.students[0], maya, { told: "now" })).rejects.toThrow();
    await pro(maya);
    m.began.set("sub_maya", secondsAhead(60));
    expect(await finishJoins()).toBe(1);
    expect(m.ended).toEqual([]);
    expect(left()).toHaveLength(1);
  });

  it("an email on a closed account and a new one is the new one's", async () => {
    const dana = await user("dana", "parent");
    const now = await user("maya", "student");
    // made later, so being the newest is not what decides
    const was = await user("maya_old", "student", "Maya", "maya@example.com");
    m.closed.add("maya_old");
    await connect(dana, was);
    await connect(dana, now);
    expect(await accountOf("Maya@example.com")).toEqual({ id: now.id, clerkId: "maya" });
    await paidLink();
    expect(await hoursOf(now)).toBe(15);
    expect((await grants()).map((g) => g.user_id)).toEqual(["maya"]);
    // two that live: the one that has proved the address
    m.closed.clear();
    m.unproven.add("maya_old");
    expect(await accountOf("maya@example.com")).toMatchObject({ clerkId: "maya" });
    // the parent's own old account does not stop a link, nor hold it
    await user("dana_old", "parent", "Dana", "dana@example.com");
    m.closed.add("dana_old");
    expect((await link()).payer_id).toBe(dana.id);
  });

  it("a closed account is given nothing: its student is invited, and hours it held go to the founder", async () => {
    const dana = await user("dana", "parent");
    const maya = await user("maya", "student");
    await connect(dana, maya);
    m.closed.add("maya");
    const { order } = await paidLink();
    expect(await grants()).toEqual([]);
    expect(m.mails.filter((x) => x.to === "maya@example.com")).toHaveLength(1);
    await orders()
      .from("private_order_students")
      .update({ user_id: maya.id })
      .eq("id", order.students[0].id)
      .throwOnError();
    expect(await finishJoins()).toBe(0);
    expect(await grants()).toEqual([]);
    expect(m.alerts.map((a) => a.key)).toContain(`private-order-closed:${order.students[0].id}`);
  });

  it("every one left half done gets its turn", async () => {
    const maya = await user("maya", "student");
    const { order } = await paidLink();
    const stuck = await user("stuck", "student");
    m.closed.add("stuck");
    const { data } = await orders()
      .from("private_orders")
      .insert(
        Array.from({ length: 20 }, (_, i) => ({
          made_for: "site",
          payer_email: "dana@example.com",
          hours: 10,
          list_cents: 1000,
          amount_cents: 1000,
          paid_checkout: `cs_stuck_${i}`,
        }))
      )
      .select("id")
      .throwOnError();
    const rows = data!.map((o, i) => ({
      // before Maya's, whichever way the ids sort
      id: `00000000-0000-4000-8000-${String(i).padStart(12, "0")}`,
      order_id: o.id,
      name: "Stuck",
      email: "stuck@example.com",
      hours: 10,
      user_id: stuck.id,
    }));
    await orders().from("private_order_students").insert(rows).throwOnError();
    m.grantFails = 1;
    await expect(joinHours(order, order.students[0], maya)).rejects.toThrow();
    expect(await finishJoins()).toBe(0);
    expect(await finishJoins()).toBe(1);
    expect(await hoursOf(maya)).toBe(15);
  });

  it("the portals match a call and an order only to an address that is proved", async () => {
    const dana = await user("dana", "parent");
    const at = callTimes(centralDay())[60];
    const call = { name: "Dana", email: dana.email, phone: PHONE, zone: "", plan: null, by: null };
    expect(await bookCall(call, at)).toMatchObject({ moved: false });
    await paidLinkOf(null);
    const bare = { id: dana.id, emails: [] };
    expect(await parentWait(bare, null)).toEqual({ wait: null, unjoined: [] });
    expect((await parentWait(as(dana), null)).wait).toMatchObject({ mine: true, pick: false });

    // the student of a parent who paid on the site reads the parent's call once that address is proved
    const maya = await user("maya", "student");
    const o = await siteOrder({ ...dana, name: "Dana Carter", phone: null }, "private-10");
    await orders()
      .from("private_orders")
      .update({ paid_checkout: `cs_${o.id}` })
      .eq("id", o.id)
      .throwOnError();
    await orders()
      .from("private_order_students")
      .insert({ order_id: o.id, name: "Maya", email: maya.email, hours: 10, user_id: maya.id })
      .throwOnError();
    m.unproven.add("dana");
    expect((await studentWait(as(maya))).line).toBeNull();
    m.unproven.clear();
    expect((await studentWait(as(maya))).line).toContain("your parent");
  });

  /** A paid link no account holds yet. */
  const paidLinkOf = async (payer_id: string | null) => {
    const { id } = await paidLink();
    await orders().from("private_orders").update({ payer_id }).eq("id", id).throwOnError();
  };

  it("booking again under another address lets the first request go", async () => {
    const dana = await user("dana", "parent");
    const times = callTimes(centralDay());
    const by = { userId: dana.id, emails: [dana.email, "work@example.com", "old@example.com"] };
    const call = { name: "Dana", phone: PHONE, zone: "", plan: null, by };
    const asked = async (email: string) =>
      (
        await orders()
          .from("marketing_leads")
          .select("details")
          .eq("email", email)
          .maybeSingle()
          .throwOnError()
      ).data?.details;
    // from before calls had a table of their own
    await orders()
      .from("marketing_leads")
      .insert({
        email: "old@example.com",
        source: "private",
        name: "Dana",
        details: { slot: centralSlot(times[70]), phone: PHONE },
      })
      .throwOnError();
    await bookCall({ ...call, email: dana.email }, times[50]);
    expect(await asked("old@example.com")).toMatchObject({ canceled: centralSlot(times[70]) });
    expect(await bookCall({ ...call, email: "work@example.com" }, times[90])).toMatchObject({
      moved: true,
    });
    expect(await takenTimes()).toEqual([times[90]]);
    expect(await asked(dana.email)).toMatchObject({ canceled: centralSlot(times[50]) });
    expect(await asked(dana.email)).not.toHaveProperty("slot");
    expect(await asked("work@example.com")).toMatchObject({ slot: centralSlot(times[90]) });
    // an address that never asked for anything gets no request of its own
    await bookCall(
      { ...call, email: dana.email, by: { ...by, emails: ["none@example.com"] } },
      times[95]
    );
    expect(await asked("none@example.com")).toBeUndefined();
  });
}
