// A Private session the student didn't come to is paid in full, once, and a class never is. Made-up people.
import { beforeEach, describe, expect, it, vi } from "vitest";
import { memorySupabase } from "@/test/memory-supabase";

const h = vi.hoisted(() => ({ client: null as unknown }));
vi.mock("server-only", () => ({}));
vi.mock("@/lib/supabase/server", () => ({ createAdminClient: () => h.client }));

import { payMissed } from "./missed";

type Rows = Record<string, unknown>[];
let bookings: Rows;
let sessions: Rows;
const booking = (o = {}) => ({
  id: "b1",
  tutor_id: "t1",
  session_id: null,
  cohort_id: null,
  plan_tier: "private",
  status: "no_show",
  scheduled_start: "2027-01-05T20:00:00Z",
  scheduled_end: "2027-01-05T21:30:00Z",
  duration_minutes: 90,
  ...o,
});
const session = (o = {}) => ({
  id: "s1",
  tutor_id: "t1",
  cohort_id: null,
  status: "scheduled",
  payout_status: "not_eligible",
  payout_amount: null,
  tutor_hours: null,
  ...o,
});
const has = (b: Rows, s: Rows = []) => {
  bookings = b;
  sessions = s;
  h.client = memorySupabase({ bookings, sessions, users: [{ id: "t1", hourly_rate: 40 }] }).client;
};
const read = async () =>
  (
    await (h.client as { from: (t: string) => { select: (c: string) => Promise<{ data: Rows }> } })
      .from("sessions")
      .select("id, status, payout_status, payout_amount, tutor_hours")
  ).data;

beforeEach(() => has([booking()]));

describe("a Private session the student missed", () => {
  it("is paid for its whole length, and only once however often it is asked", async () => {
    await payMissed(["b1"]);
    await payMissed(["b1"]);
    expect(await read()).toEqual([
      expect.objectContaining({
        status: "no_show",
        payout_status: "pending",
        payout_amount: 60,
        tutor_hours: 1.5,
      }),
    ]);
  });

  it.each(["small_group", "group"])(
    "never pays a class kept as a booking (%s)",
    async (plan_tier) => {
      has([booking({ plan_tier })]);
      await payMissed(["b1"]);
      expect(await read()).toEqual([]);
    }
  );

  it("uses the pay record it has, and leaves one already on its way alone", async () => {
    has([booking({ session_id: "s1" })], [session()]);
    await payMissed(["b1"]);
    expect(await read()).toEqual([expect.objectContaining({ id: "s1", payout_amount: 60 })]);
    has([booking({ session_id: "s1" })], [session({ payout_status: "paid", payout_amount: 25 })]);
    await payMissed(["b1"]);
    expect(await read()).toEqual([expect.objectContaining({ payout_status: "paid" })]);
  });

  it("makes no pay for a class, for a session that was held, or while another student came", async () => {
    has([booking({ cohort_id: "c1" })]);
    await payMissed(["b1"]);
    expect(await read()).toEqual([]);
    has([booking({ status: "completed" })]);
    await payMissed(["b1"]);
    expect(await read()).toEqual([]);
    has(
      [booking({ session_id: "s1" }), booking({ id: "b2", session_id: "s1", status: "completed" })],
      [session()]
    );
    await payMissed(["b1"]);
    expect(await read()).toEqual([expect.objectContaining({ payout_status: "not_eligible" })]);
  });

  it("leaves no second pay behind when the booking got its session meanwhile", async () => {
    has([booking()]);
    const tables = { bookings, sessions, users: [{ id: "t1", hourly_rate: 40 }] };
    h.client = memorySupabase(tables, {
      refuses: (action, table) => {
        if (action === "insert" && table === "sessions") bookings[0].session_id = "s1";
        return action === "delete" && table === "sessions";
      },
    }).client;
    await payMissed(["b1"]);
    expect((await read()).filter((s) => s.payout_status === "pending")).toEqual([]);
  });

  it("is paid by the next try when the first was cut short", async () => {
    has([booking()]);
    let down = true;
    const tables = { bookings, sessions, users: [{ id: "t1", hourly_rate: 40 }] };
    h.client = memorySupabase(tables, {
      refuses: (action, table) => down && action === "update" && table === "sessions",
    }).client;
    await expect(payMissed(["b1"])).rejects.toBeTruthy();
    expect((await read()).map((s) => s.payout_status)).toEqual(["not_eligible"]);
    down = false;
    await payMissed(["b1"]);
    expect(await read()).toEqual([
      expect.objectContaining({ payout_status: "pending", payout_amount: 60 }),
    ]);
  });
});
