// A student joins a class only while it and its school are open: the database writes the seat and its Pro in one
// step (join_school_class, on a real Postgres in school-time.pg.test.ts).
import { beforeEach, describe, expect, it, vi } from "vitest";

vi.mock("server-only", () => ({}));

const db = vi.hoisted(() => ({
  cls: {
    id: "c1",
    name: "Period 3",
    archived_at: null,
    school: { name: "Lakeview" },
  } as Record<string, unknown> | null,
  unread: null as { message: string } | null,
  seat: { data: "seated" as unknown, error: null as { message: string } | null },
  had: [] as { id: string }[],
  calls: [] as { name: string; args: unknown }[],
}));
vi.mock("./db", () => ({
  untypedAdmin: () => ({
    from: () => {
      const q: Record<string, unknown> = {};
      q.select = () => q;
      q.eq = () => q;
      q.is = () => q;
      q.limit = async () => ({ data: db.had, error: null });
      q.maybeSingle = async () =>
        db.unread ? { data: null, error: db.unread } : { data: db.cls, error: null };
      return q;
    },
    rpc: async (name: string, args: unknown) => (db.calls.push({ name, args }), db.seat),
  }),
}));

const { joinSchoolClass } = await import("./join-class");
const STUDENT = { id: "u1", role: "student" };

beforeEach(() => {
  db.cls = {
    id: "c1",
    name: "Period 3",
    archived_at: null,
    school: { name: "Lakeview" },
  };
  db.unread = null;
  db.seat = { data: "seated", error: null };
  db.calls.length = 0;
  db.had = [];
});

describe("joining a class", () => {
  it("seats the student and gives the school's Pro in one step", async () => {
    expect(await joinSchoolClass(STUDENT, "LKV3PQ")).toEqual({
      ok: true,
      joined: "Period 3 at Lakeview",
    });
    expect(db.calls).toEqual([
      {
        name: "join_school_class",
        args: { p_class_id: "c1", p_student_id: "u1", p_plan_id: "practice" },
      },
    ]);
  });

  it("says so to one who already sits there, and still sees to their Pro", async () => {
    db.had = [{ id: "seat" }];
    expect(await joinSchoolClass(STUDENT, "LKV3PQ")).toEqual({
      ok: false,
      error: "You're already in Period 3 at Lakeview.",
    });
    expect(db.calls).toHaveLength(1);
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
      error: "This class is closed. Check with your teacher.",
    });
  });

  it("refuses a class whose school's time has ended: no seat, no plan", async () => {
    db.seat = { data: "over", error: null };
    expect(await joinSchoolClass(STUDENT, "LKV3PQ")).toEqual({
      ok: false,
      error:
        "This school's Karman license has ended, and its classes are closed to new students. Contact your school's IT department.",
    });
  });

  it("gives no plan when the seat cannot be written", async () => {
    vi.spyOn(console, "error").mockImplementation(() => {});
    db.seat = { data: null, error: { message: "function not found" } };
    expect(await joinSchoolClass(STUDENT, "LKV3PQ")).toEqual({
      ok: false,
      error: "We couldn't add you just now. Try again in a moment.",
    });
  });

  it("an archived class, or another kind of account, never reaches the database", async () => {
    db.cls = { ...db.cls, archived_at: "2026-12-01T00:00:00Z" };
    // it says so, and names neither the class nor the school
    expect(await joinSchoolClass(STUDENT, "LKV3PQ")).toEqual({
      ok: false,
      error: "This class is closed. Check with your teacher.",
    });
    expect((await joinSchoolClass({ ...STUDENT, role: "parent" }, "LKV3PQ")).ok).toBe(false);
    expect(db.calls).toEqual([]);
  });
});
