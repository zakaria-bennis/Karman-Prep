// A class that opens again says how many came back with it, and how many did not.
import { expect, it, vi } from "vitest";

const db = vi.hoisted(() => ({
  had: 3 as number | null,
  back: 3,
  asked: [] as unknown[][],
  seat: null as unknown,
  open: true,
}));
vi.mock("server-only", () => ({}));
vi.mock("next/cache", () => ({ revalidatePath: vi.fn() }));
const ID = "11111111-1111-4111-8111-111111111111";
const CLOSED_AT = "2026-12-20T18:00:00.123456+00:00";
vi.mock("@/lib/school/access", () => ({
  VIEWING_AS: "",
  requireSchoolContext: async () => ({
    viewer: { userId: "me" },
    school: { id: "s", until: "2099-01-01" },
    role: "teacher",
    readOnly: false,
  }),
  classForMember: async (_: unknown, id: string) =>
    db.open ? { id, name: id === ID ? "Period 2" : "Period 5" } : null,
  closedClasses: async () => [{ id: ID, name: "Period 2", closedAt: CLOSED_AT }],
}));
vi.mock("@/lib/school/db", () => ({
  untypedAdmin: () => ({
    rpc: async () => ({ data: db.back, error: null }),
    from: () => {
      const q: Record<string, unknown> = { select: () => q };
      q.eq = (...x: unknown[]) => (db.asked.push(x), q);
      q.is = () => q;
      q.maybeSingle = async () => ({ data: db.seat, error: null });
      q.then = (ok: (v: unknown) => unknown) => ok({ count: db.had, error: null });
      return q;
    },
  }),
}));
vi.mock("@/lib/school/member-news", () => ({ tellHanded: vi.fn() }));
vi.mock("@/lib/school/email", () => ({ sendNudges: vi.fn() }));
vi.mock("@/lib/question-ask/limit", () => ({ takeAsk: vi.fn() }));
vi.mock("@/lib/school/class-questions", () => ({ questionsForClass: vi.fn() }));
import { moveStudent, renameClass, reopenClass } from "./actions";

it.each([
  [3, 3, "Period 2 is open again with 3 students."],
  [0, 0, "Period 2 is open again."],
  // the count could not be read: what is known is said
  [null, 1, "Period 2 is open again with 1 student."],
  [
    3,
    2,
    "Period 2 is open again with 2 students. 1 was not added because they joined another school or left yours.",
  ],
])("%s left with it and %s came back", async (had, back, message) => {
  Object.assign(db, { had, back, asked: [] });
  expect(await reopenClass({ classId: ID })).toEqual({ ok: true, message });
  // those who left at the moment it closed, and not before
  expect(db.asked).toEqual([
    ["class_id", ID],
    ["removed_at", CLOSED_AT],
  ]);
});

it("a student moved is named, with the class they are in now", async () => {
  const to = "22222222-2222-4222-8222-222222222222";
  const who = { first_name: "Ana", last_name: "Park" };
  db.seat = { id: ID, class_id: ID, student_user_id: to, student: [who] };
  expect(await moveStudent({ seatId: ID, toClassId: to })).toEqual({
    ok: true,
    message: "Ana Park moved to Period 5.",
  });
});

it("a class closed in another tab is said to be closed", async () => {
  // ID is closed, as closedClasses says
  db.open = false;
  expect(await renameClass({ classId: ID, name: "Period 9" })).toEqual({
    ok: false,
    message: "That class is closed.",
  });
  db.open = true;
});
