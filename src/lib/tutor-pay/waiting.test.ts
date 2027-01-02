// Tutor pay that waits on the founder, when there is a lot of it and when it cannot be read. Made-up people.
import { expect, it, vi } from "vitest";
import { memorySupabase, type MemoryOptions } from "@/test/memory-supabase";

const h = vi.hoisted(() => ({ client: null as unknown }));
vi.mock("server-only", () => ({}));
vi.mock("@/lib/supabase/server", () => ({ createAdminClient: () => h.client }));

import { tutorPay } from "@/lib/admin/portal/needs-owed";
import { loadTutorPay } from "./load";
import { payWaiting } from "./waiting";

const NOW = Date.parse("2027-01-20T18:00:00Z");
const has = (n: number, options: MemoryOptions = {}) => {
  h.client = memorySupabase(
    {
      users: [{ id: "t1", role: "tutor", first_name: "Elena", last_name: null, email: null }],
      sessions: Array.from({ length: n }, (_, i) => ({
        id: `s${i}`,
        tutor_id: "t1",
        cohort_id: null,
        workshop_id: null,
        scheduled_start: "2027-01-10T18:00:00Z",
        status: "completed",
        payout_status: "pending",
        payout_amount: 10,
        pay_approved_at: null,
        pay_held_at: null,
      })),
      bookings: [],
      tutor_pay_settings: [],
    },
    options
  ).client;
};

it("adds up every session that waits, past a thousand too", async () => {
  has(1300);
  expect(await payWaiting(NOW)).toEqual([
    expect.objectContaining({ tutorId: "t1", sessions: 1300, dollars: 13000 }),
  ]);
});

it("pay that could not be read is never shown as nothing to pay", async () => {
  has(3, { fails: (table) => table === "sessions" });
  await expect(loadTutorPay(NOW)).rejects.toBeTruthy();
});

it("a canceled session has no pay to approve, and a missed one has all of it", async () => {
  has(3);
  const db = h.client as ReturnType<typeof memorySupabase>["client"];
  await db.from("sessions").update({ status: "cancelled" }).eq("id", "s0");
  await db.from("sessions").update({ status: "no_show" }).eq("id", "s1");
  const { tutors } = await loadTutorPay(NOW);
  expect(tutors[0].sessions.map((s) => [s.id, s.state])).toEqual([
    ["s1", "ready"],
    ["s2", "ready"],
  ]);
  expect(await payWaiting(NOW)).toEqual([expect.objectContaining({ sessions: 2, dollars: 20 })]);
});

it("pay of someone who is not a tutor here now still waits, and is said to be theirs", async () => {
  has(2);
  const db = h.client as ReturnType<typeof memorySupabase>["client"];
  for (const role of ["student", null]) {
    await db.from("users").update({ role }).eq("id", "t1");
    expect(await payWaiting(NOW)).toEqual([
      expect.objectContaining({ name: "Elena", sessions: 2, dollars: 20, left: true }),
    ]);
    expect(await tutorPay(NOW)).toEqual([
      expect.objectContaining({
        detail: "2 sessions to approve, $20. Not a tutor here now",
        page: "/admin/money?tab=pay",
      }),
    ]);
    // the same as the page it opens
    expect((await loadTutorPay(NOW)).totals.ready).toBe(20);
  }
});

it("an admin's own Private sessions ask for nothing, and a class they taught does", async () => {
  has(2);
  const db = h.client as ReturnType<typeof memorySupabase>["client"];
  await db.from("users").update({ role: "admin" }).eq("id", "t1");
  expect(await payWaiting(NOW)).toEqual([]);
  await db.from("sessions").update({ cohort_id: "c1" }).eq("id", "s0");
  expect(await payWaiting(NOW)).toEqual([expect.objectContaining({ sessions: 1, left: false })]);
});

it("approved pay of someone who is no longer a tutor stays on Today until it is out", async () => {
  has(3);
  const db = h.client as ReturnType<typeof memorySupabase>["client"];
  const approve = (id: string) =>
    db.from("sessions").update({ pay_approved_at: "2027-01-12T18:00:00Z" }).eq("id", id);
  const said = async () => (await tutorPay(NOW)).map((n) => n.detail);
  await approve("s0");
  // a tutor here now pays it out themselves
  expect(await said()).toEqual(["2 sessions to approve, $20"]);
  await db.from("users").update({ role: "student" }).eq("id", "t1");
  const back = "They can pay it out once they are a tutor again";
  expect(await said()).toEqual([`2 sessions to approve, $20. 1 session approved, $10. ${back}`]);
  await approve("s1");
  await approve("s2");
  expect(await said()).toEqual([`3 sessions approved, $30. ${back}`]);
  await db.from("sessions").update({ payout_status: "paid" }).eq("tutor_id", "t1");
  expect(await said()).toEqual([]);
});

it("with approval off, only the pay of someone who has left is there", async () => {
  has(2);
  const db = h.client as ReturnType<typeof memorySupabase>["client"];
  await db.from("tutor_pay_settings").insert({ id: true, needs_approval: false });
  expect(await tutorPay(NOW)).toEqual([]);
  await db.from("users").update({ role: null }).eq("id", "t1");
  expect((await tutorPay(NOW)).map((n) => n.detail)).toEqual([
    "2 sessions approved, $20. They can pay it out once they are a tutor again",
  ]);
});
