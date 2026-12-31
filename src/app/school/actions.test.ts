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
const CLOSED = "66666666-6666-4666-8666-666666666666";
const OTHER_USER = "33333333-3333-4333-8333-333333333333";
const ME = "44444444-4444-4444-8444-444444444444";

const state = { role: "teacher" as "teacher" | "admin", readOnly: false };
const ctx = () => ({
  viewer: { userId: ME, clerkId: "dev_seed_me", firstName: "Thomas", email: "t@karman.local" },
  school: { id: "school-1", name: "Lakeview", until: "2027-08-31", paid: false },
  role: state.role,
  readOnly: state.readOnly,
});
const myClass = {
  id: MINE,
  name: "Period 3",
  joinCode: "LKV3PQ",
  teacherUserId: ME,
  teacherName: "T",
  createdAt: "",
};

/** More classes the caller sees (a test sets them). */
const more: (typeof myClass)[] = [];

const VIEWING_AS = "You're viewing as someone else, so nothing can be changed.";
vi.mock("@/lib/school/access", () => ({
  VIEWING_AS,
  requireSchoolContext: vi.fn(async () => ctx()),
  classForMember: vi.fn(async (_c: unknown, id: string) => (id === MINE ? myClass : null)),
  visibleClasses: vi.fn(async () => [myClass, ...more]),
  closedClasses: vi.fn(async () => [{ ...myClass, id: CLOSED, closedAt: "2026-06-01T00:00:00Z" }]),
}));

/** Every write that reaches the database is recorded; reads answer from `rows`. */
const writes: { table: string; op: string }[] = [];
/** What the last insert held. */
let inserted: unknown = null;
const rows: Record<string, unknown> = {};
/** What a read of many rows answers, by table (nothing unless a test sets it). */
const lists: Record<string, unknown[]> = {};
/** Tables whose reads of many rows fail (a test sets them). */
const failing = new Set<string>();
/** Tables whose writes fail (a test sets them). */
const failingWrites = new Set<string>();
function query(table: string) {
  const q: Record<string, unknown> = {};
  let wrote = false;
  const chain = () => q;
  for (const m of ["select", "eq", "in", "is", "gte", "lte", "not", "order", "limit", "ilike"])
    q[m] = chain;
  for (const op of ["insert", "update", "delete", "upsert"])
    q[op] = (values: unknown) => {
      wrote = true;
      if (op === "insert") inserted = values;
      if (!failingWrites.has(table)) writes.push({ table, op });
      return q;
    };
  q.maybeSingle = async () => ({ data: rows[table] ?? null, error: null });
  q.single = async () => ({ data: rows[table] ?? null, error: null });
  q.then = (ok: (v: unknown) => unknown) =>
    ok(
      (wrote ? failingWrites : failing).has(table)
        ? { data: null, error: { message: wrote ? "write failed" : "read failed" } }
        : { data: lists[table] ?? [], error: null }
    );
  return q;
}
/** The two database functions, as the tests need them. claim_school_nudges claims each asked student
 *  once across calls (the database's lock and record), unless a test limits it with `only` or fails
 *  it; close_school_class answers how many students left (`close.left`; null for no such class) or fails. Each call is recorded. */
const claim = {
  only: null as string[] | null,
  error: null as { message: string } | null,
  taken: new Set<string>(),
  calls: [] as { p_student_ids: string[] }[],
};
const close = {
  left: 0 as number | null,
  error: null as { message: string } | null,
  calls: [] as { p_school_id: string; p_class_id: string; p_actor_id: string }[],
};
/** Calls of the two steps that answer plainly. */
const steps: { name: string; args: Record<string, unknown> }[] = [];
async function rpc(name: string, args: Record<string, unknown>) {
  // the database answers after a moment, so two requests at once interleave as they would
  await new Promise((r) => setTimeout(r, 0));
  if (name === "close_school_class") {
    close.calls.push(args as (typeof close.calls)[number]);
    return close.error ? { data: null, error: close.error } : { data: close.left, error: null };
  }
  if (name === "reopen_school_class" || name === "move_school_student") {
    steps.push({ name, args });
    return { data: name === "move_school_student" ? true : 3, error: null };
  }
  if (name !== "claim_school_nudges") throw new Error(`unexpected rpc ${name}`);
  const asked = args.p_student_ids as string[];
  claim.calls.push({ p_student_ids: asked });
  if (claim.error) return { data: null, error: claim.error };
  const ids = asked.filter(
    (id) => (!claim.only || claim.only.includes(id)) && !claim.taken.has(id)
  );
  for (const id of ids) claim.taken.add(id);
  return { data: ids.map((id) => ({ student_user_id: id, nudge_id: `nudge-${id}` })), error: null };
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
vi.mock("@/lib/school/db", () => ({ untypedAdmin: () => ({ from: query, rpc }) }));
vi.mock("@/lib/school/email", () => ({
  sendNudgeEmail: vi.fn(async () => false),
  sendInviteEmail: vi.fn(async () => false),
}));
vi.mock("@/lib/school/plan-bridge", () => ({ revokeSchoolPracticeIfUnseated: vi.fn() }));
vi.mock("@/lib/school/teachers", async (actual) => ({
  ...(await actual<typeof import("@/lib/school/teachers")>()),
  isMember: vi.fn(async (_s: string, id: string) => id === OTHER_USER),
}));

const chosen = vi.hoisted(() => ({ ids: ["q1", "q2"] as string[] | null, had: [] as string[] }));
vi.mock("@/lib/school/class-questions", () => ({
  questionsForClass: vi.fn(async (_k: string, _t: string, had: ReadonlySet<string>) => {
    chosen.had = [...had];
    return chosen.ids;
  }),
}));

const actions = await import("./actions");
const admin = await import("./admin-actions");

beforeEach(() => {
  state.role = "teacher";
  state.readOnly = false;
  writes.length = 0;
  for (const k of Object.keys(rows)) delete rows[k];
  for (const k of Object.keys(lists)) delete lists[k];
  claim.only = null;
  claim.error = null;
  claim.taken.clear();
  claim.calls.length = 0;
  close.left = 0;
  chosen.ids = ["q1", "q2"];
  close.error = null;
  close.calls.length = 0;
  steps.length = 0;
  failing.clear();
  failingWrites.clear();
});

const NOT_FOUND = { ok: false, message: "That class was not found." };
// a due date the action accepts on any day the tests run: a fixed date lapses once it passes
const SOON = new Date(Date.now() + 5 * 86400000).toISOString().slice(0, 10);

describe("a teacher's class actions refuse other classes", () => {
  it("assign", async () => {
    const r = await actions.assignWork({
      classIds: [THEIRS],
      kind: "full_length_test",
      targetId: null,
      dueOn: SOON,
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
  it("a skill that is not on the list, a missing Domain, a date out of range", async () => {
    const base = { classIds: [MINE], dueOn: SOON };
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
    expect((await actions.createClass({ name: "   ", teacherUserId: null })).ok).toBe(false);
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
  it("assigns to every class of a big school at once, and says so in words past the limit", async () => {
    const id = (n: number) => `55555555-5555-4555-8555-${String(n).padStart(12, "0")}`;
    const to = (n: number) =>
      actions.assignWork({
        classIds: Array.from({ length: n }, (_, i) => id(i)),
        kind: "skill_practice",
        targetId: "m-linear-functions",
        dueOn: new Date(Date.now() + 5 * 86400000).toISOString().slice(0, 10),
      });
    more.push(...Array.from({ length: 36 }, (_, i) => ({ ...myClass, id: id(i) })));
    expect((await to(36)).ok).toBe(true);
    more.length = 0;
    expect(await to(201)).toEqual({ ok: false, message: "Pick fewer classes." });
  });
});

describe("the same questions for the class, or each student's own", () => {
  const work = (over: object = {}) =>
    actions.assignWork({
      classIds: [MINE],
      kind: "skill_practice",
      targetId: "m-linear-functions",
      dueOn: SOON,
      ...over,
    });

  it("keeps one list of questions on the homework, the same for every class it goes to", async () => {
    more.push({ ...myClass, id: THEIRS });
    lists.school_assignments = [{ question_ids: ["old"] }];
    expect((await work({ classIds: [MINE, THEIRS] })).ok).toBe(true);
    more.length = 0;
    expect(inserted).toMatchObject([
      { class_id: MINE, question_ids: ["q1", "q2"] },
      { class_id: THEIRS, question_ids: ["q1", "q2"] },
    ]);
    expect(chosen.had).toEqual(["old"]);
  });

  it("keeps none when it is personalized, or a full-length test", async () => {
    await work({ personalized: true });
    expect((inserted as object[])[0]).not.toHaveProperty("question_ids");
    await work({ kind: "full_length_test", targetId: null });
    expect((inserted as object[])[0]).not.toHaveProperty("question_ids");
  });

  it("says so, and assigns nothing, when the bank has too few", async () => {
    chosen.ids = null;
    const r = await work();
    expect(r.ok).toBe(false);
    expect(r.message).toContain("Personalized");
    expect(writes).toEqual([]);
  });
});

describe("homework for some of a class", () => {
  const SEAT = "66666666-6666-4666-8666-666666666666";
  const few = (over: object = {}) =>
    actions.assignWork({
      classIds: [MINE],
      kind: "skill_practice",
      targetId: "m-linear-functions",
      dueOn: SOON,
      seatIds: [SEAT],
      ...over,
    });

  it("goes to the students whose seats are in the class", async () => {
    lists.school_seats = [{ id: SEAT, student_user_id: OTHER_USER }];
    const r = await few();
    expect(r.ok).toBe(true);
    expect(r.message).toMatch(/^Sent to 1 student, due /);
    expect(writes).toEqual([{ table: "school_assignments", op: "insert" }]);
  });

  it("refuses a seat that is not in the class, and writes nothing", async () => {
    // the read is held to the class, so another class's seat does not come back
    lists.school_seats = [];
    expect(await few()).toEqual({
      ok: false,
      message: "Those students are not in this class.",
    });
    expect(writes).toEqual([]);
  });

  it("refuses more than one class, an empty pick and another teacher's class", async () => {
    lists.school_seats = [{ id: SEAT, student_user_id: OTHER_USER }];
    expect((await few({ classIds: [MINE, THEIRS] })).message).toBe("Pick students from one class.");
    expect((await few({ seatIds: [] })).message).toBe("Pick a student.");
    expect(await few({ classIds: [THEIRS] })).toEqual(NOT_FOUND);
    expect(writes).toEqual([]);
  });

  it("assigns nothing when the students cannot be read", async () => {
    failing.add("school_seats");
    vi.spyOn(console, "error").mockImplementation(() => {});
    expect((await few()).ok).toBe(false);
    expect(writes).toEqual([]);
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
});

describe("nothing changes while a Karman admin is viewing as a member", () => {
  const REFUSED = { ok: false, message: VIEWING_AS };
  const soon = new Date(Date.now() + 5 * 86400000).toISOString().slice(0, 10);
  it.each(["teacher", "admin"] as const)("as a %s, every action refuses", async (role) => {
    state.role = role;
    state.readOnly = true;
    rows.school_seats = {
      id: OTHER_USER,
      class_id: MINE,
      student_user_id: OTHER_USER,
      student: null,
    };
    rows.school_assignments = { id: OTHER_USER, class_id: MINE, title: "x", due_on: soon };
    expect(await actions.createClass({ name: "Period 4", teacherUserId: null })).toEqual(REFUSED);
    expect(await actions.renameClass({ classId: MINE, name: "New" })).toEqual(REFUSED);
    expect(await actions.archiveClass({ classId: MINE })).toEqual(REFUSED);
    expect(await actions.newJoinCode({ classId: MINE })).toEqual(REFUSED);
    expect(await actions.reopenClass({ classId: CLOSED })).toEqual(REFUSED);
    expect(await actions.moveStudent({ seatId: OTHER_USER, toClassId: MINE })).toEqual(REFUSED);
    expect(await actions.changeDue({ assignmentId: OTHER_USER, dueOn: soon })).toEqual(REFUSED);
    expect(
      await actions.assignWork({
        classIds: [MINE],
        kind: "skill_practice",
        targetId: "m-linear-functions",
        dueOn: soon,
      })
    ).toEqual(REFUSED);
    expect(await actions.cancelAssignment({ assignmentId: OTHER_USER })).toEqual(REFUSED);
    expect(await actions.removeStudent({ seatId: OTHER_USER })).toEqual(REFUSED);
    expect(await actions.nudgeStudents({ classId: MINE, seatIds: [OTHER_USER] })).toEqual(REFUSED);
    if (role === "admin") {
      expect(await admin.inviteMember({ email: "a@b.org", role: "teacher" })).toEqual(REFUSED);
      expect(await admin.revokeInvite({ inviteId: OTHER_USER })).toEqual(REFUSED);
      expect(await admin.removeMember({ userId: OTHER_USER })).toEqual(REFUSED);
      expect(await admin.changeRole({ userId: OTHER_USER, role: "admin" })).toEqual(REFUSED);
      expect(await admin.handClass({ classId: MINE, teacherUserId: OTHER_USER })).toEqual(REFUSED);
    }
    expect(writes).toEqual([]);
  });
});

describe("invites", () => {
  beforeEach(() => {
    state.role = "admin";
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

describe("a nudge is its email", () => {
  const seat = (id: string, name: string) => ({
    id,
    student_user_id: id,
    student: { first_name: name, email: `${name.toLowerCase()}@school.test` },
  });
  const TWO = [seat(OTHER_USER, "Kai"), seat(ME, "Kit")];

  it("gives every claim back when no email went out", async () => {
    lists.school_seats = TWO;
    const result = await actions.nudgeStudents({ classId: MINE, seatIds: [OTHER_USER, ME] });
    expect(result).toEqual({
      ok: false,
      message: "The nudge could not be sent. Try again in a little while.",
    });
    expect(writes).toEqual([{ table: "school_nudges", op: "delete" }]);
  });

  it("counts only the students it reached, and gives back the claim of one it did not", async () => {
    lists.school_seats = TWO;
    const { sendNudgeEmail } = await import("@/lib/school/email");
    vi.mocked(sendNudgeEmail).mockResolvedValueOnce(true).mockResolvedValueOnce(false);
    const result = await actions.nudgeStudents({ classId: MINE, seatIds: [OTHER_USER, ME] });
    expect(result).toEqual({ ok: true, message: "Nudged 1 student. 1 could not be reached." });
    expect(writes).toEqual([{ table: "school_nudges", op: "delete" }]);
  });
});

describe("closing a class, held by the database", () => {
  it("closes an empty class of mine, through the guarded function only", async () => {
    const r = await actions.archiveClass({ classId: MINE });
    expect(r).toEqual({ ok: true, message: "Period 3 is closed." });
    expect(close.calls).toEqual([{ p_school_id: "school-1", p_class_id: MINE, p_actor_id: ME }]);
    expect(writes).toEqual([]);
  });

  it("closes one with students too", async () => {
    close.left = 47;
    expect((await actions.archiveClass({ classId: MINE })).ok).toBe(true);
  });

  it("refuses when the database cannot answer, or the class is already gone", async () => {
    vi.spyOn(console, "error").mockImplementation(() => {});
    close.error = { message: "function not found" };
    expect(await actions.archiveClass({ classId: MINE })).toEqual({
      ok: false,
      message: "We couldn't close the class. Try again.",
    });
    close.error = null;
    close.left = null;
    expect(await actions.archiveClass({ classId: MINE })).toEqual(NOT_FOUND);
  });

  it("never asks the database to close another teacher's class", async () => {
    expect(await actions.archiveClass({ classId: THEIRS })).toEqual(NOT_FOUND);
    expect(close.calls).toEqual([]);
  });
});

describe("one nudge a day, held by the database", () => {
  const seat = (id: string, name: string) => ({
    id,
    student_user_id: id,
    student: { first_name: name, email: `${name.toLowerCase()}@school.test` },
  });

  it("emails only the students the database claimed", async () => {
    lists.school_seats = [seat(OTHER_USER, "Kai"), seat(ME, "Kit")];
    claim.only = [ME];
    const { sendNudgeEmail } = await import("@/lib/school/email");
    vi.mocked(sendNudgeEmail).mockClear().mockResolvedValue(true);
    const result = await actions.nudgeStudents({ classId: MINE, seatIds: [OTHER_USER, ME] });
    expect(result).toEqual({ ok: true, message: "Nudged 1 student. 1 already had one today." });
    expect(vi.mocked(sendNudgeEmail).mock.calls.map((c) => c[0])).toEqual(["kit@school.test"]);
    expect(writes).toEqual([]);
    vi.mocked(sendNudgeEmail).mockReset().mockResolvedValue(false);
  });

  it("sends nothing when everyone was nudged in the last 20 hours", async () => {
    lists.school_seats = [seat(OTHER_USER, "Kai")];
    claim.only = [];
    const { sendNudgeEmail } = await import("@/lib/school/email");
    vi.mocked(sendNudgeEmail).mockClear();
    expect(await actions.nudgeStudents({ classId: MINE, seatIds: [OTHER_USER] })).toEqual({
      ok: true,
      message: "Already nudged today. You can send one a day.",
    });
    expect(sendNudgeEmail).not.toHaveBeenCalled();
  });

  it("refuses, and emails nobody, when the claim cannot be made", async () => {
    lists.school_seats = [seat(OTHER_USER, "Kai")];
    claim.error = { message: "down" };
    vi.spyOn(console, "error").mockImplementation(() => {});
    const { sendNudgeEmail } = await import("@/lib/school/email");
    vi.mocked(sendNudgeEmail).mockClear();
    expect(await actions.nudgeStudents({ classId: MINE, seatIds: [OTHER_USER] })).toEqual({
      ok: false,
      message: "We couldn't send the nudge. Try again.",
    });
    expect(sendNudgeEmail).not.toHaveBeenCalled();
    expect(writes).toEqual([]);
  });

  it("two presses at once email the child once", async () => {
    lists.school_seats = [seat(OTHER_USER, "Kai")];
    const { sendNudgeEmail } = await import("@/lib/school/email");
    vi.mocked(sendNudgeEmail).mockClear().mockResolvedValue(true);
    const [one, two] = await Promise.all([
      actions.nudgeStudents({ classId: MINE, seatIds: [OTHER_USER] }),
      actions.nudgeStudents({ classId: MINE, seatIds: [OTHER_USER] }),
    ]);
    expect(sendNudgeEmail).toHaveBeenCalledTimes(1);
    expect([one.message, two.message].sort()).toEqual([
      "Already nudged today. You can send one a day.",
      "Nudged 1 student.",
    ]);
    vi.mocked(sendNudgeEmail).mockReset().mockResolvedValue(false);
  });

  it("asks in one sorted order, each student once, so two requests never deadlock", async () => {
    const ids = [OTHER_USER, ME].sort();
    lists.school_seats = [seat(ids[1], "Zed"), seat(ids[0], "Ada"), seat(ids[1], "Zed")];
    await actions.nudgeStudents({ classId: MINE, seatIds: [ids[1], ids[0]] });
    expect(claim.calls.map((c) => c.p_student_ids)).toEqual([ids]);
  });

  it("asks the database for each student once, by their user id", async () => {
    lists.school_seats = [seat(OTHER_USER, "Kai")];
    await actions.nudgeStudents({ classId: MINE, seatIds: [OTHER_USER] });
    expect(claim.calls.map((c) => c.p_student_ids)).toEqual([[OTHER_USER]]);
  });
});

describe("a new class", () => {
  beforeEach(() => told.tellHanded.mockClear());
  it("is the teacher's own, and whoever's an admin picks from the school", async () => {
    rows.school_classes = { id: MINE };
    const make = (teacherUserId: string | null) =>
      actions.createClass({ name: "Period 4", teacherUserId });
    await make(OTHER_USER);
    expect(inserted).toMatchObject({ teacher_user_id: ME });
    expect(told.tellHanded).not.toHaveBeenCalled();
    state.role = "admin";
    await make(OTHER_USER);
    expect(inserted).toMatchObject({ teacher_user_id: OTHER_USER });
    // the teacher hears of it; the admin who takes it, or a class with nobody, tells no one
    expect(told.tellHanded).toHaveBeenCalledExactlyOnceWith(
      OTHER_USER,
      expect.objectContaining({ className: "Period 4" })
    );
    await make(null);
    expect(inserted).toMatchObject({ teacher_user_id: null });
    writes.length = 0;
    expect((await make(THEIRS)).ok).toBe(false);
    expect(writes).toEqual([]);
  });
});

describe("a closed class", () => {
  it("opens again when it is theirs, and no other does", async () => {
    expect(await actions.reopenClass({ classId: CLOSED })).toEqual({
      ok: true,
      message: "Period 3 is open again.",
    });
    expect(steps[0].args).toEqual({ p_school_id: "school-1", p_class_id: CLOSED });
    expect(await actions.reopenClass({ classId: THEIRS })).toEqual(NOT_FOUND);
    expect(steps).toHaveLength(1);
  });
});

describe("homework's due date", () => {
  const change = (dueOn: string) => actions.changeDue({ assignmentId: OTHER_USER, dueOn });
  it("moves within the coming year, for a class of theirs", async () => {
    rows.school_assignments = { id: OTHER_USER, class_id: MINE, title: "x", due_on: SOON };
    expect((await change(SOON)).ok).toBe(true);
    expect(writes).toEqual([{ table: "school_assignments", op: "update" }]);
    expect((await change("2020-01-01")).ok).toBe(false);
    rows.school_assignments = { id: OTHER_USER, class_id: THEIRS, title: "x", due_on: SOON };
    expect((await change(SOON)).ok).toBe(false);
    expect(writes).toHaveLength(1);
  });
});

describe("moving a student", () => {
  it("goes between two classes of theirs only, in one step", async () => {
    const theirSeat = {
      id: OTHER_USER,
      class_id: MINE,
      student_user_id: OTHER_USER,
      student: null,
    };
    rows.school_seats = theirSeat;
    expect((await actions.moveStudent({ seatId: OTHER_USER, toClassId: MINE })).ok).toBe(true);
    expect(steps[0]).toMatchObject({
      name: "move_school_student",
      args: { p_seat_id: OTHER_USER, p_to_class_id: MINE, p_actor_id: ME },
    });
    expect(await actions.moveStudent({ seatId: OTHER_USER, toClassId: THEIRS })).toEqual(NOT_FOUND);
    rows.school_seats = { ...theirSeat, class_id: THEIRS };
    expect((await actions.moveStudent({ seatId: OTHER_USER, toClassId: MINE })).ok).toBe(false);
    expect(steps).toHaveLength(1);
  });
});

describe("removing a student", () => {
  it("reports the removal when ending the plan fails", async () => {
    rows.school_seats = {
      id: OTHER_USER,
      class_id: MINE,
      student_user_id: OTHER_USER,
      student: { clerk_id: "clerk_kai", first_name: "Kai" },
    };
    const { revokeSchoolPracticeIfUnseated } = await import("@/lib/school/plan-bridge");
    vi.mocked(revokeSchoolPracticeIfUnseated).mockRejectedValueOnce(new Error("grants down"));
    vi.spyOn(console, "error").mockImplementation(() => {});
    expect(await actions.removeStudent({ seatId: OTHER_USER })).toEqual({
      ok: true,
      message: "Kai left Period 3.",
    });
    expect(writes).toEqual([{ table: "school_seats", op: "update" }]);
  });

  it("ends no plan when the seat could not be removed", async () => {
    rows.school_seats = {
      id: OTHER_USER,
      class_id: MINE,
      student_user_id: OTHER_USER,
      student: { clerk_id: "clerk_kai", first_name: "Kai" },
    };
    failingWrites.add("school_seats");
    const { revokeSchoolPracticeIfUnseated } = await import("@/lib/school/plan-bridge");
    vi.mocked(revokeSchoolPracticeIfUnseated).mockClear();
    expect(await actions.removeStudent({ seatId: OTHER_USER })).toEqual({
      ok: false,
      message: "We couldn't remove them. Try again.",
    });
    expect(revokeSchoolPracticeIfUnseated).not.toHaveBeenCalled();
  });
});
