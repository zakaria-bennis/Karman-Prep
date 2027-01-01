// The school admin's own actions (admin-actions.ts): they stay inside the school, invites go out within the day's
// number, and whoever a change is about is told. Who may call them at all is in actions.test.ts.
import { beforeEach, describe, expect, it, vi } from "vitest";
vi.mock("server-only", () => ({}));
vi.mock("next/cache", () => ({ revalidatePath: vi.fn() }));

const MINE = "11111111-1111-4111-8111-111111111111";
const OTHER_USER = "33333333-3333-4333-8333-333333333333";
const ME = "44444444-4444-4444-8444-444444444444";

/** The school's classes as they are when a press arrives. */
const now = vi.hoisted(() => ({
  classes: [] as { id: string; teacherUserId: string | null; teacherName: string | null }[],
  closed: [] as { id: string }[],
}));
vi.mock("@/lib/school/access", () => ({
  VIEWING_AS: "",
  requireSchoolContext: async () => ({
    viewer: { userId: ME, clerkId: "dev_seed_me", firstName: "Thomas", email: "t@karman.local" },
    school: { id: "school-1", name: "Lakeview", until: "2027-08-31", paid: false },
    role: "admin",
    readOnly: false,
  }),
  visibleClasses: async () => now.classes,
  closedClasses: async () => now.closed,
}));

/** Every write that reaches the database is recorded; reads answer from `rows` (one) and `lists` (many). */
const writes: { table: string; op: string }[] = [];
const rows: Record<string, unknown> = {};
const lists: Record<string, unknown[]> = {};
/** Tables whose writes fail (a test sets them). */
const failingWrites = new Set<string>();
function query(table: string) {
  const q: Record<string, unknown> = {};
  let failed = false;
  for (const m of ["select", "eq", "is", "lte", "limit", "ilike"]) q[m] = () => q;
  for (const op of ["insert", "update", "delete", "upsert"])
    q[op] = () => {
      failed = failingWrites.has(table);
      if (!failed) writes.push({ table, op });
      return q;
    };
  q.maybeSingle = async () => ({ data: rows[table] ?? null, error: null });
  q.then = (ok: (v: unknown) => unknown) =>
    ok(
      failed
        ? { data: null, error: { message: "write failed" } }
        : { data: lists[table] ?? [], error: null }
    );
  return q;
}
const place = vi.hoisted(() => {
  const back = vi.fn(async () => undefined);
  return { back, take: vi.fn(async (): Promise<object> => ({ ok: true, giveBack: back })) };
});
const told = vi.hoisted(() => ({
  tellHanded: vi.fn(),
  tellRole: vi.fn(),
  tellRemoved: vi.fn(),
}));
vi.mock("@/lib/school/member-news", () => told);
vi.mock("@/lib/question-ask/limit", () => ({ takeAsk: place.take }));
vi.mock("@/lib/school/db", () => ({ untypedAdmin: () => ({ from: query }) }));
vi.mock("@/lib/school/email", () => ({ sendInviteEmail: vi.fn(async () => false) }));
vi.mock("@/lib/school/teachers", async (actual) => ({
  ...(await actual<typeof import("@/lib/school/teachers")>()),
  isMember: vi.fn(async (_s: string, id: string) => id === OTHER_USER),
}));

const admin = await import("./admin-actions");

beforeEach(() => {
  writes.length = 0;
  for (const kept of [rows, lists]) for (const k of Object.keys(kept)) delete kept[k];
  failingWrites.clear();
  vi.clearAllMocks();
});

describe("admin actions stay inside the school", () => {
  it("cannot remove or demote themselves", async () => {
    expect((await admin.removeMember({ userId: ME })).ok).toBe(false);
    expect((await admin.changeRole({ userId: ME, role: "teacher" })).ok).toBe(false);
    expect(writes).toEqual([]);
  });
  it("cannot hand a class to someone outside the school, or remove a stranger", async () => {
    const stranger = "55555555-5555-4555-8555-555555555555";
    expect(await admin.handClass({ classId: MINE, teacherUserId: stranger, from: null })).toEqual({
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
});

describe("invites", () => {
  beforeEach(() => {
    place.back.mockClear();
  });
  it("closes an expired invite to the same email before sending a new one", async () => {
    const r = await admin.inviteMember({ email: "new@school.org", role: "teacher" });
    expect(r.ok).toBe(true);
    expect(writes).toEqual([
      { table: "school_invites", op: "update" },
      { table: "school_invites", op: "insert" },
    ]);
  });
  it("stops at the school's invites for the day, and gives back one that was not saved", async () => {
    const message = "Your school has sent 100 invites today. You can send more tomorrow.";
    place.take.mockResolvedValueOnce({ ok: false, why: "limit" });
    expect(await admin.resendInvite({ inviteId: OTHER_USER })).toEqual({ ok: false, message });
    place.take.mockResolvedValueOnce({ ok: false, why: "limit" });
    const invited = await admin.inviteMember({ email: "new@school.org", role: "teacher" });
    expect(invited).toEqual({ ok: false, message });
    expect(place.take).toHaveBeenCalledWith("school-invites:school-1", 100);
    expect(writes).toEqual([]);
    failingWrites.add("school_invites");
    expect((await admin.inviteMember({ email: "new@school.org", role: "teacher" })).ok).toBe(false);
    failingWrites.delete("school_invites");
    expect(place.back).toHaveBeenCalledOnce();
  });
  it("says whose invite it is when the email already had one", async () => {
    const spy = vi.spyOn(await import("@/lib/school/invites"), "saveInvite");
    spy.mockResolvedValueOnce({ role: "admin", again: true });
    const r = await admin.inviteMember({ email: "new@school.org", role: "admin" });
    expect(r.message).toMatch(
      /^new@school\.org already had an invite\. It is for an administrator\./
    );
    spy.mockRestore();
  });
  it("sends an open invite again, with its days started over", async () => {
    lists.school_invites = [{ email: "new@school.org", role: "teacher" }];
    const { sendInviteEmail } = await import("@/lib/school/email");
    vi.mocked(sendInviteEmail).mockResolvedValueOnce(true);
    const r = await admin.resendInvite({ inviteId: OTHER_USER });
    expect(r).toEqual({ ok: true, message: "Invite sent to new@school.org again." });
    expect(writes).toEqual([{ table: "school_invites", op: "update" }]);
    expect(place.back).not.toHaveBeenCalled();
    lists.school_invites = [];
    expect((await admin.resendInvite({ inviteId: OTHER_USER })).ok).toBe(false);
    expect(place.back).toHaveBeenCalledOnce();
  });
  it("removing a teacher also closes any invite still open for them", async () => {
    rows.users = { email: "gone@school.org" };
    lists.school_members = [{ user_id: ME }];
    told.tellRemoved.mockClear();
    const r = await admin.removeMember({ userId: OTHER_USER });
    expect(r.ok).toBe(true);
    expect(told.tellRemoved).toHaveBeenCalledExactlyOnceWith(OTHER_USER, expect.anything());
    expect(writes).toEqual([
      { table: "school_classes", op: "update" },
      { table: "school_members", op: "delete" },
      { table: "school_invites", op: "update" },
    ]);
  });
});

describe("who a change is about is told", () => {
  it("a class handed over, but not one the admin takes", async () => {
    lists.school_classes = [{ name: "Period 3" }];
    expect((await admin.handClass({ classId: MINE, teacherUserId: null, from: ME })).ok).toBe(true);
    expect(told.tellHanded).not.toHaveBeenCalled();
    expect(
      (await admin.handClass({ classId: MINE, teacherUserId: OTHER_USER, from: null })).ok
    ).toBe(true);
    expect(told.tellHanded).toHaveBeenCalledExactlyOnceWith(OTHER_USER, {
      from: "Thomas",
      classId: MINE,
      className: "Period 3",
      fresh: false,
    });
  });
  it("an old page does not take a class from the teacher it was given since", async () => {
    const give = () => admin.handClass({ classId: MINE, teacherUserId: OTHER_USER, from: null });
    const said = async () => (await give()).message;
    // no row was as the page had it
    now.classes = [{ id: MINE, teacherUserId: "someone", teacherName: "Joan Pike" }];
    expect(await give()).toEqual({
      ok: false,
      message: "This class already has a teacher: Joan Pike. Reload the page.",
    });
    now.classes = [{ id: MINE, teacherUserId: null, teacherName: null }];
    expect(await said()).toBe("This class no longer has a teacher. Reload the page.");
    // the same press again
    now.classes = [{ id: MINE, teacherUserId: OTHER_USER, teacherName: "Joan Pike" }];
    expect(await said()).toBe("The class has a new teacher.");
    now.classes = [];
    now.closed = [{ id: MINE }];
    expect(await said()).toBe("That class is closed.");
    now.closed = [];
    expect(await said()).toBe("That class is not one of yours.");
    expect(told.tellHanded).not.toHaveBeenCalled();
  });
  it.each([
    [0, "Access removed."],
    [1, "Access removed. Their class needs a new teacher."],
    [2, "Access removed. Their classes need a new teacher."],
  ])("who leaves %s classes behind", async (n, message) => {
    lists.school_members = [{ user_id: ME }];
    now.classes = Array.from({ length: n }, () => ({
      id: MINE,
      teacherUserId: OTHER_USER,
      teacherName: null,
    }));
    expect(await admin.removeMember({ userId: OTHER_USER })).toEqual({ ok: true, message });
    now.classes = [];
  });
  it("a new role, only once it is saved", async () => {
    expect((await admin.changeRole({ userId: OTHER_USER, role: "admin" })).ok).toBe(false);
    expect(told.tellRole).not.toHaveBeenCalled();
    lists.school_members = [{ user_id: OTHER_USER }];
    expect((await admin.changeRole({ userId: OTHER_USER, role: "admin" })).ok).toBe(true);
    expect(told.tellRole).toHaveBeenCalledExactlyOnceWith(
      OTHER_USER,
      expect.objectContaining({ admin: true })
    );
  });
});
