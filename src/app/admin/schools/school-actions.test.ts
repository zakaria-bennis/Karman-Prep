// What the founder does to a school on file, and to a request he turns down.
import { beforeEach, describe, expect, it, vi } from "vitest";
import type { FakeAnswer, FakeOp } from "@/test/fake-supabase";

const t = vi.hoisted(() => ({
  answer: (() => ({})) as (op: FakeOp) => FakeAnswer,
  ops: [] as FakeOp[],
  rpc: vi.fn(async (_name: string, _args: object) => ({ data: true as unknown, error: null })),
  admin: true,
  add: vi.fn(async (..._: unknown[]) => "We emailed them an invite."),
  log: vi.fn(async (..._: unknown[]) => true),
  off: vi.fn(async (_s: string, _u: string) => true),
}));
vi.mock("server-only", () => ({}));
vi.mock("next/cache", () => ({ revalidatePath: vi.fn() }));
vi.mock("@/lib/admin/portal/activity", () => ({ logAdmin: t.log }));
vi.mock("@/lib/school/member-news", () => ({ tellRemoved: vi.fn(), tellRole: vi.fn() }));
vi.mock("@/lib/school/teachers", () => ({ takeOffSchool: t.off }));
vi.mock("./add-admin", async (actual) => ({
  ...(await actual<typeof import("./add-admin")>()),
  addAdmin: t.add,
}));
vi.mock("@/lib/auth/admin-guard", () => {
  class AdminRequiredError extends Error {}
  return {
    AdminRequiredError,
    requireAdmin: async () => {
      if (!t.admin) throw new AdminRequiredError();
      return { clerkId: "c1", userId: "admin-1" };
    },
  };
});
vi.mock("@/lib/admin/plans", async () => {
  const { fakeSupabase } = await import("@/test/fake-supabase");
  return {
    adminDb: () => {
      const f = fakeSupabase((op) => (t.ops.push(op), t.answer(op)));
      return { ...f.client, rpc: t.rpc };
    },
  };
});

const a = await import("./school-actions");

const SCHOOL = "6f1c2a3b-4d5e-4f60-8a7b-9c0d1e2f3a4b";
const DANA = "7f1c2a3b-4d5e-4f60-8a7b-9c0d1e2f3a4b";
const ASKED = "8f1c2a3b-4d5e-4f60-8a7b-9c0d1e2f3a4b";
const world = (over: Record<string, unknown> = {}) => {
  t.answer = (op) => ({
    data:
      op.action !== "select"
        ? null
        : (over[op.table] ??
          (op.table === "schools" ? { id: SCHOOL, name: "Lakeside High" } : null)),
  });
};
beforeEach(() => {
  vi.clearAllMocks();
  t.ops = [];
  t.admin = true;
  world();
});

describe("a school's time", () => {
  it("is marked paid with a new last day, in one step, and kept in his log", async () => {
    const r = await a.setSchoolTime({ schoolId: SCHOOL, until: "2099-06-30", paid: true });
    expect(r).toEqual({
      ok: true,
      message: "Lakeside High is paid until June 30, 2099. Its students have Pro through that day.",
    });
    expect(t.rpc).toHaveBeenCalledWith("set_school_time", {
      p_school_id: SCHOOL,
      p_until: "2099-06-30",
      p_paid: true,
    });
    expect(t.log).toHaveBeenCalledOnce();
  });
  it("cannot end in the past, and is nobody's but an admin's", async () => {
    const past = { schoolId: SCHOOL, until: "2020-06-30", paid: true };
    expect((await a.setSchoolTime(past)).ok).toBe(false);
    t.admin = false;
    const now = { ...past, until: "2099-06-30" };
    expect(await a.setSchoolTime(now)).toEqual({ ok: false, error: "Admins only." });
    expect(await a.closeSchool({ schoolId: SCHOOL })).toEqual({ ok: false, error: "Admins only." });
    expect(await a.settleRequest({ id: SCHOOL, goingAhead: false })).toEqual({
      ok: false,
      error: "Admins only.",
    });
    expect(t.rpc).not.toHaveBeenCalled();
  });
  it("is refused when another window changed or closed it since this one opened", async () => {
    const send = (over: object) =>
      a.setSchoolTime({
        schoolId: SCHOOL,
        until: "2099-09-30",
        paid: true,
        was: "2099-06-30",
        ...over,
      });
    world({ schools: { id: SCHOOL, name: "Lakeside High", free_until: "2099-08-31" } });
    expect(await send({})).toEqual({
      ok: false,
      error: "The last day was changed to August 31, 2099 in the meantime. Look again.",
    });
    const shut = { free_until: "2099-06-30", closed_at: "2026-12-31T00:00:00Z" };
    world({ schools: { id: SCHOOL, name: "Lakeside High", ...shut } });
    expect((await send({ closed: false })).ok).toBe(false);
    expect(t.rpc).not.toHaveBeenCalled();
    expect((await send({ closed: true })).ok).toBe(true);
  });
  it("says so when a school was closed already", async () => {
    t.rpc.mockResolvedValueOnce({ data: false, error: null });
    expect((await a.closeSchool({ schoolId: SCHOOL })).ok).toBe(false);
    expect(t.log).not.toHaveBeenCalled();
  });
});

describe("a school's admins", () => {
  const remove = (id: string) => a.removeSchoolAdmin({ schoolId: SCHOOL, id });
  it("someone at another open school is not added, and at a closed one or this one is", async () => {
    const add = (school_id: string, closed_at: string | null) => {
      world({
        users: [{ id: DANA }],
        school_members: [
          { school_id, role: "admin", school: { name: "Lakeview High School", closed_at } },
        ],
      });
      return a.addSchoolAdmin({ schoolId: SCHOOL, email: "dana@school.test", sure: true });
    };
    expect(await add(ASKED, null)).toEqual({
      ok: false,
      error:
        "dana@school.test already has access to Lakeview High School. An account can belong to one school only. Use another email address.",
    });
    expect(t.add).not.toHaveBeenCalled();
    expect((await add(ASKED, "2026-12-01T00:00:00Z")).ok).toBe(true);
    expect(t.add).toHaveBeenCalledOnce();
    // and one who runs this one already is told so, not added a second time
    expect(await add(SCHOOL, null)).toEqual({
      ok: false,
      error: "dana@school.test is an administrator of Lakeside High already.",
    });
    expect(t.add).toHaveBeenCalledOnce();
  });
  it("asks once, says who a student or a parent is, and adds them when told", async () => {
    world({
      users: [{ id: DANA, role: "student", first_name: "Dana", last_name: "Lee" }],
      school_members: [],
    });
    const who = { schoolId: SCHOOL, email: "dana@school.test" };
    expect(await a.addSchoolAdmin(who)).toEqual({
      ok: false,
      ask: true,
      error:
        "dana@school.test is the student account of Dana Lee. They see its classes and students, and are told.",
    });
    expect(t.add).not.toHaveBeenCalled();
    expect((await a.addSchoolAdmin({ ...who, sure: true })).ok).toBe(true);
    expect(t.add).toHaveBeenCalledOnce();
  });
  it("one is always left, and a teacher is not taken off here", async () => {
    world({ school_members: [{ user_id: DANA }], school_invites: [] });
    expect(await remove(DANA)).toEqual({
      ok: false,
      error: "A school needs an administrator. Add another one first.",
    });
    expect((await remove(ASKED)).ok).toBe(false);
    expect(t.off).not.toHaveBeenCalled();
  });
  it("the last who has signed in stays while the other is only invited", async () => {
    world({ school_members: [{ user_id: DANA }], school_invites: [{ id: ASKED }] });
    expect(await remove(DANA)).toEqual({
      ok: false,
      error: "No other administrator has signed in yet. Remove this one after another has.",
    });
    expect(t.off).not.toHaveBeenCalled();
    expect((await remove(ASKED)).ok).toBe(true);
  });
  it("takes one off, or cancels the invite of one who never came, and writes down whose", async () => {
    world({
      school_members: [{ user_id: DANA, user: { email: "dana@school.test" } }, { user_id: SCHOOL }],
      school_invites: [{ id: ASKED, email: "new@school.test" }],
    });
    expect((await remove(DANA)).ok).toBe(true);
    expect(t.off).toHaveBeenCalledWith(SCHOOL, DANA);
    // the line holds the account's id, so deleting the account blanks it
    expect(t.log.mock.lastCall!.slice(1)).toEqual([
      "school admin",
      `school:${SCHOOL}:${DANA}`,
      "Removed dana@school.test, an administrator of Lakeside High",
    ]);
    expect((await remove(ASKED)).ok).toBe(true);
    expect(t.ops.at(-1)).toMatchObject({ table: "school_invites", action: "update" });
    expect(t.log.mock.lastCall![3]).toBe(
      "Removed new@school.test, an administrator of Lakeside High"
    );
  });
});

describe("a request he turns down", () => {
  it("keeps what they wrote, and can be put back", async () => {
    world({ marketing_leads: { id: SCHOOL, details: { school: "Lakeside High", phone: "1" } } });
    expect((await a.settleRequest({ id: SCHOOL, goingAhead: false })).ok).toBe(true);
    expect(t.ops.at(-1)?.payload).toEqual({
      details: { school: "Lakeside High", phone: "1", notGoingAhead: expect.any(String) },
    });
    world({
      marketing_leads: { id: SCHOOL, details: { school: "Lakeside High", notGoingAhead: "x" } },
    });
    await a.settleRequest({ id: SCHOOL, goingAhead: true });
    expect(t.ops.at(-1)?.payload).toEqual({ details: { school: "Lakeside High" } });
  });
});
