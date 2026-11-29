// Every school action refuses what the caller may not do: a teacher cannot touch another teacher's
// class or any admin action, an admin cannot reach another school's rows, and bad input is refused
// before anything is written.
import { beforeEach, describe, expect, it, vi } from "vitest";

vi.mock("server-only", () => ({}));
vi.mock("next/cache", () => ({ revalidatePath: vi.fn() }));
vi.mock("next/navigation", () => ({
  redirect: vi.fn((url: string) => {
    throw Object.assign(new Error("NEXT_REDIRECT"), { digest: `NEXT_REDIRECT;${url}` });
  }),
}));

const MINE = "11111111-1111-4111-8111-111111111111";
const THEIRS = "22222222-2222-4222-8222-222222222222";
const OTHER_USER = "33333333-3333-4333-8333-333333333333";
const ME = "44444444-4444-4444-8444-444444444444";

const state = { role: "teacher" as "teacher" | "admin" };
const ctx = () => ({
  viewer: { userId: ME, clerkId: "dev_seed_me", firstName: "Thomas", email: "t@karman.local" },
  school: { id: "school-1", name: "Lakeview", freeUntil: "2027-08-31", billingStatus: "free_year" },
  role: state.role,
});
const myClass = {
  id: MINE,
  name: "Period 3",
  joinCode: "LKV3PQ",
  teacherUserId: ME,
  teacherName: "T",
  createdAt: "",
};

vi.mock("@/lib/school/access", () => ({
  requireSchoolContext: vi.fn(async () => ctx()),
  classForMember: vi.fn(async (_c: unknown, id: string) => (id === MINE ? myClass : null)),
  visibleClasses: vi.fn(async () => [myClass]),
}));

/** Every write that reaches the database is recorded; reads answer from `rows`. */
const writes: { table: string; op: string }[] = [];
const rows: Record<string, unknown> = {};
function query(table: string) {
  const q: Record<string, unknown> = {};
  const chain = () => q;
  for (const m of ["select", "eq", "in", "is", "gte", "not", "order", "limit", "ilike"])
    q[m] = chain;
  for (const op of ["insert", "update", "delete", "upsert"])
    q[op] = () => {
      writes.push({ table, op });
      return q;
    };
  q.maybeSingle = async () => ({ data: rows[table] ?? null, error: null });
  q.single = async () => ({ data: rows[table] ?? null, error: null });
  q.then = (ok: (v: unknown) => unknown) => ok({ data: [], error: null });
  return q;
}
vi.mock("@/lib/school/db", () => ({ untypedAdmin: () => ({ from: query }) }));
vi.mock("@/lib/school/email", () => ({
  sendNudgeEmail: vi.fn(async () => false),
  sendInviteEmail: vi.fn(async () => false),
}));
vi.mock("@/lib/school/plan-bridge", () => ({ revokeSchoolPracticeIfUnseated: vi.fn() }));
vi.mock("@/lib/school/seat-sync", () => ({ syncSeatsQuietly: vi.fn() }));
vi.mock("@/lib/school/billing", () => ({
  renewalCheckoutUrl: vi.fn(async () => "https://checkout.stripe.test"),
  schoolPortalUrl: vi.fn(async () => "https://billing.stripe.test"),
  recordRenewal: vi.fn(async () => true),
}));
vi.mock("@/lib/school/teachers", () => ({
  isMember: vi.fn(async (_s: string, id: string) => id === OTHER_USER),
}));

const actions = await import("./actions");
const admin = await import("./admin-actions");

beforeEach(() => {
  state.role = "teacher";
  writes.length = 0;
  for (const k of Object.keys(rows)) delete rows[k];
});

const NOT_FOUND = { ok: false, message: "That class was not found." };

describe("a teacher's class actions refuse other classes", () => {
  it("assign", async () => {
    const r = await actions.assignWork({
      classIds: [THEIRS],
      kind: "full_length_test",
      targetId: null,
      dueOn: "2026-12-10",
    });
    expect(r).toEqual(NOT_FOUND);
    expect(writes).toEqual([]);
  });
  it("new join code, rename and close", async () => {
    expect(await actions.newJoinCode({ classId: THEIRS })).toEqual(NOT_FOUND);
    expect(await actions.renameClass({ classId: THEIRS, name: "Mine now" })).toEqual(NOT_FOUND);
    expect(await actions.archiveClass({ classId: THEIRS })).toEqual(NOT_FOUND);
    expect(writes).toEqual([]);
  });
  it("nudge", async () => {
    expect(await actions.nudgeStudents({ classId: THEIRS, seatIds: [OTHER_USER] })).toEqual(
      NOT_FOUND
    );
    expect(writes).toEqual([]);
  });
  it("remove a student seated in another class", async () => {
    rows.school_seats = {
      id: OTHER_USER,
      class_id: THEIRS,
      student_user_id: OTHER_USER,
      student: null,
    };
    expect(await actions.removeStudent({ seatId: OTHER_USER })).toEqual({
      ok: false,
      message: "That student was not found.",
    });
    expect(writes).toEqual([]);
  });
  it("take off homework of another class", async () => {
    rows.school_assignments = {
      id: OTHER_USER,
      class_id: THEIRS,
      title: "x",
      due_on: "2026-12-01",
    };
    expect(await actions.cancelAssignment({ assignmentId: OTHER_USER })).toEqual({
      ok: false,
      message: "That assignment was not found.",
    });
    expect(writes).toEqual([]);
  });
});

describe("bad input is refused before any write", () => {
  it("a skill that is not one of the 72, a missing Domain, a date out of range", async () => {
    const base = { classIds: [MINE], dueOn: "2026-12-10" };
    expect(
      (await actions.assignWork({ ...base, kind: "skill_practice", targetId: "nope" })).ok
    ).toBe(false);
    expect((await actions.assignWork({ ...base, kind: "domain_quiz", targetId: null })).ok).toBe(
      false
    );
    expect(
      (
        await actions.assignWork({
          ...base,
          kind: "full_length_test",
          targetId: null,
          dueOn: "2031-01-01",
        })
      ).ok
    ).toBe(false);
    expect(
      (
        await actions.assignWork({
          ...base,
          kind: "full_length_test",
          targetId: null,
          dueOn: "soon",
        })
      ).ok
    ).toBe(false);
    expect(writes).toEqual([]);
  });
  it("an empty class name and ids that are not ids", async () => {
    expect((await actions.createClass({ name: "   " })).ok).toBe(false);
    expect((await actions.removeStudent({ seatId: "1 or 1=1" })).ok).toBe(false);
    expect(writes).toEqual([]);
  });
  it("assigns to my own class", async () => {
    const r = await actions.assignWork({
      classIds: [MINE],
      kind: "skill_practice",
      targetId: "m-linear-functions",
      dueOn: new Date(Date.now() + 5 * 86400000).toISOString().slice(0, 10),
    });
    expect(r.ok).toBe(true);
    expect(writes).toEqual([{ table: "school_assignments", op: "insert" }]);
  });
});

describe("admin actions refuse teachers", () => {
  const ONLY = { ok: false, message: "Only a school admin can do that." };
  it("every one of them", async () => {
    expect(await admin.inviteMember({ email: "a@b.org", role: "teacher" })).toEqual(ONLY);
    expect(await admin.revokeInvite({ inviteId: OTHER_USER })).toEqual(ONLY);
    expect(await admin.removeMember({ userId: OTHER_USER })).toEqual(ONLY);
    expect(await admin.changeRole({ userId: OTHER_USER, role: "admin" })).toEqual(ONLY);
    expect(await admin.handClass({ classId: MINE, teacherUserId: ME })).toEqual(ONLY);
    expect(await admin.startRenewal()).toEqual(ONLY);
    expect(await admin.openBilling()).toEqual(ONLY);
    expect(await admin.confirmRenewal("cs_test_abc")).toBe(false);
    expect(writes).toEqual([]);
  });
});

describe("admin actions stay inside the school", () => {
  beforeEach(() => {
    state.role = "admin";
  });
  it("cannot remove or demote themselves", async () => {
    expect((await admin.removeMember({ userId: ME })).ok).toBe(false);
    expect((await admin.changeRole({ userId: ME, role: "teacher" })).ok).toBe(false);
    expect(writes).toEqual([]);
  });
  it("cannot hand a class to someone outside the school, or remove a stranger", async () => {
    const stranger = "55555555-5555-4555-8555-555555555555";
    expect(await admin.handClass({ classId: MINE, teacherUserId: stranger })).toEqual({
      ok: false,
      message: "That teacher is not part of your school.",
    });
    expect((await admin.removeMember({ userId: stranger })).ok).toBe(false);
    expect(writes).toEqual([]);
  });
  it("checks the email before inviting", async () => {
    expect((await admin.inviteMember({ email: "not an email", role: "teacher" })).ok).toBe(false);
    expect(writes).toEqual([]);
  });
  it("sends an admin to Stripe", async () => {
    await expect(admin.startRenewal()).rejects.toThrow("NEXT_REDIRECT");
  });
});
