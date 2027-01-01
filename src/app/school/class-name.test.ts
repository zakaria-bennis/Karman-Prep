// Two classes can have the same name, and the teacher hears of it: in a new class, and in a new name.
import { beforeEach, expect, it, vi } from "vitest";

const db = vi.hoisted(() => ({ writes: 0 }));
vi.mock("server-only", () => ({}));
vi.mock("next/cache", () => ({ revalidatePath: vi.fn() }));
const cls = (id: string, name: string) => ({ id, name, joinCode: "LKV3PQ", teacherUserId: "me" });
const MINE = "11111111-1111-4111-8111-111111111111";
vi.mock("@/lib/school/access", () => ({
  VIEWING_AS: "",
  requireSchoolContext: async () => ({
    viewer: { userId: "me" },
    school: { id: "s", until: "2099-01-01" },
    role: "teacher",
    readOnly: false,
  }),
  classForMember: async () => cls(MINE, "Period 2"),
  visibleClasses: async () => [cls(MINE, "Period 2"), cls("other", "Period 3")],
  closedClasses: async () => [],
}));
vi.mock("@/lib/school/db", () => ({
  untypedAdmin: () => ({
    from: () => {
      const q: Record<string, unknown> = {};
      for (const m of ["select", "eq", "is", "insert", "update"]) q[m] = () => q;
      q.single = q.maybeSingle = async () => ({ data: { id: "new" }, error: null });
      q.then = (ok: (v: unknown) => unknown) => (db.writes++, ok({ data: [], error: null }));
      return q;
    },
  }),
}));
vi.mock("@/lib/school/member-news", () => ({ tellHanded: vi.fn() }));
vi.mock("@/lib/school/email", () => ({ sendNudges: vi.fn() }));
vi.mock("@/lib/question-ask/limit", () => ({ takeAsk: vi.fn() }));
vi.mock("@/lib/school/class-questions", () => ({ questionsForClass: vi.fn() }));
import { createClass, renameClass } from "./actions";

const TWIN = "Another class has the same name.";
beforeEach(() => void (db.writes = 0));

it("a new class with a name that is taken is made, and says so", async () => {
  expect(await createClass({ name: "period 3", teacherUserId: null })).toMatchObject({
    ok: true,
    message: `period 3 is ready. ${TWIN}`,
  });
  expect(await createClass({ name: "Period 4", teacherUserId: null })).toMatchObject({
    message: "Period 4 is ready.",
  });
});

it("so does a class renamed as another is, and not one that keeps its own", async () => {
  const to = (name: string) => renameClass({ classId: MINE, name });
  expect(await to("Period 3")).toEqual({ ok: true, message: `Renamed to Period 3. ${TWIN}` });
  expect(await to("Period 2")).toEqual({ ok: true, message: "Renamed to Period 2." });
});
