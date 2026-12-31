// A student joins a class only while it is open: the seat is written by the database under a lock on
// the class (seat_student_in_open_class), so a close at the same moment can never leave a seat in a
// closed class. Only a new seat changes the yearly seat count.
import { beforeEach, describe, expect, it, vi } from "vitest";

vi.mock("server-only", () => ({}));
const grant = vi.hoisted(() => vi.fn(async () => "granted"));
const sync = vi.hoisted(() => vi.fn(async () => {}));
const time = vi.hoisted(() => vi.fn(async () => ({ endsAt: "2027-06-30T12:00:00Z", over: false })));
vi.mock("./plan-bridge", () => ({ grantSchoolPractice: grant, schoolTime: time }));
vi.mock("@/lib/reserve/notify", () => ({ later: (work: () => unknown) => work() }));
vi.mock("./seat-sync", () => ({ syncSeatsQuietly: sync }));

const db = vi.hoisted(() => ({
  cls: {
    id: "c1",
    name: "Period 3",
    school_id: "s1",
    archived_at: null,
    school: { name: "Lakeview" },
  } as Record<string, unknown> | null,
  unread: null as { message: string } | null,
  seat: { data: "seated" as unknown, error: null as { message: string } | null },
  calls: [] as { name: string; args: unknown }[],
}));
vi.mock("./db", () => ({
  untypedAdmin: () => ({
    from: () => {
      const q: Record<string, unknown> = {};
      q.select = () => q;
      q.eq = () => q;
      q.maybeSingle = async () =>
        db.unread ? { data: null, error: db.unread } : { data: db.cls, error: null };
      return q;
    },
    rpc: async (name: string, args: unknown) => (db.calls.push({ name, args }), db.seat),
  }),
}));

const { joinSchoolClass } = await import("./join-class");
const STUDENT = { id: "u1", clerkId: "clerk_u1", role: "student" };

beforeEach(() => {
  db.cls = {
    id: "c1",
    name: "Period 3",
    school_id: "s1",
    archived_at: null,
    school: { name: "Lakeview" },
  };
  db.unread = null;
  db.seat = { data: "seated", error: null };
  db.calls.length = 0;
  grant.mockClear();
  sync.mockClear();
});

describe("joining a class", () => {
  it("seats the student through the guarded function and counts the seat", async () => {
    expect(await joinSchoolClass(STUDENT, "LKV3PQ")).toEqual({
      ok: true,
      joined: "Period 3 at Lakeview",
    });
    expect(db.calls).toEqual([
      { name: "seat_student_in_open_class", args: { p_class_id: "c1", p_student_id: "u1" } },
    ]);
    expect(sync).toHaveBeenCalledWith("s1");
    expect(grant).toHaveBeenCalledWith({ studentClerkId: "clerk_u1", schoolId: "s1" });
  });

  it("a class that could not be read is not a wrong code", async () => {
    vi.spyOn(console, "error").mockImplementationOnce(() => undefined);
    db.unread = { message: "fetch failed" };
    expect(await joinSchoolClass(STUDENT, "LKV3PQ")).toEqual({
      ok: false,
      error: "We couldn't add you just now. Try again in a moment.",
    });
    expect(db.calls).toEqual([]);
  });

  it("refuses a class closed between reading it and seating the student", async () => {
    db.seat = { data: "closed", error: null };
    expect(await joinSchoolClass(STUDENT, "LKV3PQ")).toEqual({
      ok: false,
      error: "No class has that code. Check it with your teacher.",
    });
    expect(grant).not.toHaveBeenCalled();
    expect(sync).not.toHaveBeenCalled();
  });

  it("refuses a class whose school's time has ended: no seat, no plan, no count", async () => {
    time.mockResolvedValueOnce({ endsAt: "2026-06-30T12:00:00Z", over: true });
    expect(await joinSchoolClass(STUDENT, "LKV3PQ")).toEqual({
      ok: false,
      error:
        "This school's time with Karman has ended, so its classes can't take new students. Check with your teacher.",
    });
    expect(time).toHaveBeenCalledWith("s1");
    expect(db.calls).toEqual([]);
    expect(grant).not.toHaveBeenCalled();
    expect(sync).not.toHaveBeenCalled();
  });

  it("seats no one when the school's time could not be read", async () => {
    time.mockRejectedValueOnce(new Error("fetch failed"));
    await expect(joinSchoolClass(STUDENT, "LKV3PQ")).rejects.toThrow("fetch failed");
    expect(db.calls).toEqual([]);
  });

  it("a student already in the class keeps their plan and changes no count", async () => {
    db.seat = { data: "already", error: null };
    expect((await joinSchoolClass(STUDENT, "LKV3PQ")).ok).toBe(true);
    expect(sync).not.toHaveBeenCalled();
    expect(grant).toHaveBeenCalled();
  });

  it("gives no plan when the seat cannot be written", async () => {
    vi.spyOn(console, "error").mockImplementation(() => {});
    db.seat = { data: null, error: { message: "function not found" } };
    expect(await joinSchoolClass(STUDENT, "LKV3PQ")).toEqual({
      ok: false,
      error: "We couldn't add you just now. Try again in a moment.",
    });
    expect(grant).not.toHaveBeenCalled();
  });

  it("an archived class, or another kind of account, never reaches the database", async () => {
    db.cls = { ...db.cls, archived_at: "2026-12-01T00:00:00Z" };
    expect((await joinSchoolClass(STUDENT, "LKV3PQ")).ok).toBe(false);
    expect((await joinSchoolClass({ ...STUDENT, role: "parent" }, "LKV3PQ")).ok).toBe(false);
    expect(db.calls).toEqual([]);
  });
});
