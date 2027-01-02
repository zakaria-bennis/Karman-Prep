// Tutor pay actions: a non-admin is refused before anything is touched, inputs are checked first,
// and each press only matches a pay record in the state it expects. A recording fake, no network.
import { beforeEach, describe, expect, it, vi } from "vitest";
import type { FakeAnswer, FakeOp } from "@/test/fake-supabase";

const db = vi.hoisted(() => ({
  admin: true,
  ops: [] as FakeOp[],
  /** The in-memory database instead of the recording fake. */
  real: null as unknown,
  fake: null as null | { client: { from: (t: string) => unknown }; ops: FakeOp[] },
  answer: (() => ({})) as (op: FakeOp) => FakeAnswer,
}));
const ADMIN = "11111111-1111-4111-8111-111111111111";

vi.mock("server-only", () => ({}));
vi.mock("next/cache", () => ({ revalidatePath: vi.fn() }));
vi.mock("@/lib/auth/admin-guard", () => {
  class AdminRequiredError extends Error {}
  return {
    AdminRequiredError,
    requireAdmin: async () => {
      if (!db.admin) throw new AdminRequiredError("Admin role required");
      return { clerkId: "admin_clerk", userId: ADMIN };
    },
  };
});
const setting = vi.hoisted(() => ({ saved: [] as [boolean, string][] }));
vi.mock("@/lib/tutor-pay/setting", () => ({
  setPayNeedsApproval: async (on: boolean, by: string) => void setting.saved.push([on, by]),
}));
vi.mock("@/lib/admin/portal/db", async () => {
  const { fakeSupabase } = await import("@/test/fake-supabase");
  return {
    adb: () => {
      if (db.real) return db.real;
      // one recording fake for the whole test, however many clients an action makes
      db.fake ??= fakeSupabase((op) => db.answer(op));
      const f = db.fake;
      db.ops = f.ops;
      const from = (t: string) => {
        const c = f.client.from(t) as Record<string, unknown>;
        // .not() and .or() come after the write has started, so the last op is this one
        c.not = (...args: unknown[]) => (f.ops[f.ops.length - 1].filters.push(["not", ...args]), c);
        c.or = (...args: unknown[]) => (f.ops[f.ops.length - 1].filters.push(["or", ...args]), c);
        return c;
      };
      return { from };
    },
  };
});

import {
  approveAllPay,
  approveSessionPay,
  holdSessionPay,
  releaseSessionPay,
  setPayApproval,
  setTutorRate,
} from "./pay-actions";

const T1 = "22222222-2222-4222-8222-222222222222";
const S1 = "33333333-3333-4333-8333-333333333333";

beforeEach(() => {
  db.admin = true;
  db.ops = [];
  db.fake = null;
  db.real = null;
  db.answer = () => ({ data: [{ id: S1 }] });
  setting.saved = [];
});

const has = (op: FakeOp, ...f: unknown[]) =>
  op.filters.some((x) => JSON.stringify(x) === JSON.stringify(f));

const CALLS: Array<[string, () => Promise<{ ok: boolean }>]> = [
  ["setPayApproval", () => setPayApproval({ on: false })],
  ["setTutorRate", () => setTutorRate({ tutorId: T1, rate: 40 })],
  ["approveSessionPay", () => approveSessionPay({ sessionId: S1 })],
  ["approveAllPay", () => approveAllPay({ tutorId: T1 })],
  ["holdSessionPay", () => holdSessionPay({ sessionId: S1 })],
  ["releaseSessionPay", () => releaseSessionPay({ sessionId: S1 })],
];

describe("a non-admin is refused by every Tutor pay action", () => {
  it.each(CALLS)("%s refuses and touches no table", async (_name, call) => {
    db.admin = false;
    expect(await call()).toEqual({ ok: false, error: "Only admins can do this." });
    expect(db.ops).toEqual([]);
    expect(setting.saved).toEqual([]);
  });
});

describe("the approval setting", () => {
  it("is saved by the admin, either way, with who changed it", async () => {
    expect((await setPayApproval({ on: false })).ok).toBe(true);
    expect((await setPayApproval({ on: true })).ok).toBe(true);
    expect(setting.saved).toEqual([
      [false, ADMIN],
      [true, ADMIN],
    ]);
  });

  it("takes only true or false", async () => {
    expect((await setPayApproval({ on: "no" })).ok).toBe(false);
    expect((await setPayApproval(null)).ok).toBe(false);
    expect(setting.saved).toEqual([]);
  });
});

describe("inputs are checked before anything else", () => {
  it("refuses a bad id or a bad rate without touching the database", async () => {
    expect((await setTutorRate({ tutorId: "nope", rate: 40 })).ok).toBe(false);
    expect(await setTutorRate({ tutorId: T1, rate: -5 })).toEqual({
      ok: false,
      error: "A rate can't be below zero.",
    });
    expect((await setTutorRate({ tutorId: T1, rate: "40" })).ok).toBe(false);
    expect((await approveSessionPay({ sessionId: "x" })).ok).toBe(false);
    expect((await approveAllPay({})).ok).toBe(false);
    expect((await holdSessionPay(null)).ok).toBe(false);
    expect((await releaseSessionPay({ sessionId: 7 })).ok).toBe(false);
    expect(db.ops).toEqual([]);
  });
});

describe("setTutorRate", () => {
  it("saves the rate on a tutor only", async () => {
    expect(await setTutorRate({ tutorId: T1, rate: 42.5 })).toEqual({
      ok: true,
      message: "Rate saved.",
    });
    const [op] = db.ops;
    expect(op).toMatchObject({ table: "users", action: "update", payload: { hourly_rate: 42.5 } });
    expect(has(op, "eq", "id", T1)).toBe(true);
    expect(has(op, "eq", "role", "tutor")).toBe(true);
  });

  it("says so when the person is not a tutor", async () => {
    db.answer = () => ({ data: [] });
    expect(await setTutorRate({ tutorId: T1, rate: 40 })).toEqual({
      ok: false,
      error: "That tutor was not found.",
    });
  });
});

describe("approving", () => {
  it("approves only a pay record that is waiting: pending, not approved, not held", async () => {
    expect((await approveSessionPay({ sessionId: S1 })).ok).toBe(true);
    const [op] = db.ops;
    expect(op).toMatchObject({ table: "sessions", action: "update" });
    expect(op.payload).toMatchObject({ pay_approved_by_user_id: ADMIN });
    expect(has(op, "eq", "payout_status", "pending")).toBe(true);
    expect(has(op, "is", "pay_approved_at", null)).toBe(true);
    expect(has(op, "is", "pay_held_at", null)).toBe(true);
    expect(has(op, "eq", "id", S1)).toBe(true);
  });

  it("changes nothing on a second press", async () => {
    db.answer = () => ({ data: [] });
    expect(await approveSessionPay({ sessionId: S1 })).toEqual({
      ok: false,
      error: "That session's pay is not waiting on you.",
    });
  });

  it("approves all of one tutor's waiting sessions and says how many", async () => {
    db.answer = () => ({ data: [{ id: "a" }, { id: "b" }, { id: "c" }] });
    expect(await approveAllPay({ tutorId: T1 })).toEqual({
      ok: true,
      message: "3 sessions approved.",
    });
    const [op] = db.ops;
    expect(has(op, "eq", "tutor_id", T1)).toBe(true);
    expect(has(op, "is", "pay_held_at", null)).toBe(true);
    expect(has(op, "eq", "payout_status", "pending")).toBe(true);
    // a canceled one has no pay, so it is neither approved nor counted
    expect(has(op, "neq", "status", "cancelled")).toBe(true);
  });
});

describe("holding", () => {
  it("holds pay that is still with Karman and takes back an approval", async () => {
    expect((await holdSessionPay({ sessionId: S1 })).ok).toBe(true);
    const [op] = db.ops;
    expect(op.payload).toMatchObject({ pay_approved_at: null, pay_approved_by_user_id: null });
    expect((op.payload as { pay_held_at: string }).pay_held_at).toBeTruthy();
    // his own, so nothing takes it off but him
    expect(op.payload).toMatchObject({ pay_held_for: null });
    expect(has(op, "eq", "payout_status", "pending")).toBe(true);
  });

  it("makes a hold of the site his own, and leaves one that is his already", async () => {
    const { memorySupabase } = await import("@/test/memory-supabase");
    const { releaseHold } = await import("@/lib/tutor-pay/hold");
    const at = "2027-01-10T18:00:00Z";
    const pay = { payout_status: "pending", pay_held_at: at, pay_held_for: "attendance" };
    const mem = memorySupabase({ sessions: [{ id: S1, ...pay }] });
    db.real = mem.client;
    expect((await holdSessionPay({ sessionId: S1 })).ok).toBe(true);
    await releaseHold(mem.client as never, S1);
    expect(mem.tables.sessions[0]).toMatchObject({
      pay_held_at: expect.any(String),
      pay_held_for: null,
    });
    expect((await holdSessionPay({ sessionId: S1 })).ok).toBe(false);
  });

  it("cannot hold pay that has already gone out", async () => {
    db.answer = () => ({ data: [] });
    expect((await holdSessionPay({ sessionId: S1 })).ok).toBe(false);
  });

  it("releases a hold, leaving the session to be approved again", async () => {
    expect(await releaseSessionPay({ sessionId: S1 })).toEqual({ ok: true, message: "Released." });
    const [op] = db.ops;
    expect(op.payload).toEqual({ pay_held_at: null, pay_held_for: null });
    expect(has(op, "not", "pay_held_at", "is", null)).toBe(true);
  });
});
