// The walls between schools and between teachers: every page and action reaches a class only through
// visibleClasses and classForMember, so what those return is all a member can ever open. The rows here
// answer the reads' own filters, as Postgres would: drop a filter and a test fails.
import { beforeEach, describe, expect, it, vi } from "vitest";

vi.mock("server-only", () => ({}));
vi.mock("next/navigation", () => ({ redirect: vi.fn() }));
vi.mock("@/lib/auth/dev-auth", () => ({ safeAuth: vi.fn() }));
vi.mock("@/lib/supabase/queries/admin", () => ({ resolveEffectiveClerkId: vi.fn() }));
vi.mock("@clerk/nextjs/server", () => ({ clerkClient: vi.fn() }));

type Row = Record<string, unknown>;
let classes: Row[] = [];
function query() {
  let rows = [...classes];
  const q: Record<string, unknown> = {};
  q.select = () => q;
  q.order = () => q;
  q.eq = (c: string, v: unknown) => ((rows = rows.filter((r) => r[c] === v)), q);
  q.is = (c: string, v: unknown) => ((rows = rows.filter((r) => (r[c] ?? null) === v)), q);
  q.then = (ok: (v: unknown) => unknown) => Promise.resolve({ data: rows, error: null }).then(ok);
  return q;
}
vi.mock("@/lib/school/db", () => ({ untypedAdmin: () => ({ from: query }) }));

const { classForMember, visibleClasses } = await import("./access");
type Ctx = Parameters<typeof visibleClasses>[0];

const cls = (id: string, name: string, school: string, teacher: string | null, over: Row = {}) => ({
  id,
  name,
  join_code: "ABCDEF",
  school_id: school,
  teacher_user_id: teacher,
  created_at: "2026-11-01T00:00:00Z",
  archived_at: null,
  ...over,
});
const as = (userId: string, role: "teacher" | "admin", school: string) =>
  ({ viewer: { userId }, role, school: { id: school } }) as unknown as Ctx;

beforeEach(() => {
  classes = [
    cls("a10", "Period 10", "north", "ann"),
    cls("a2", "Period 2", "north", "ann"),
    cls("b1", "Period 1", "north", "ben"),
    cls("none", "After school", "north", null),
    cls("old", "Last year", "north", "ann", { archived_at: "2026-06-01T00:00:00Z" }),
    cls("s1", "Period 1", "south", "sam"),
  ];
});
const ids = async (ctx: Ctx) => (await visibleClasses(ctx)).map((c) => c.id);

describe("the walls", () => {
  it("a teacher has only their own classes, in the order of their names", async () => {
    expect(await ids(as("ann", "teacher", "north"))).toEqual(["a2", "a10"]);
    expect(await ids(as("ben", "teacher", "north"))).toEqual(["b1"]);
  });

  it("a teacher never opens another teacher's class, nor one with no teacher", async () => {
    const ann = as("ann", "teacher", "north");
    expect((await classForMember(ann, "a2"))?.name).toBe("Period 2");
    expect(await classForMember(ann, "b1")).toBeNull();
    expect(await classForMember(ann, "none")).toBeNull();
  });

  it("an admin has every open class of their school and none of another's", async () => {
    const admin = as("ada", "admin", "north");
    expect((await ids(admin)).sort()).toEqual(["a10", "a2", "b1", "none"]);
    expect(await classForMember(admin, "s1")).toBeNull();
    expect(await ids(as("sue", "admin", "south"))).toEqual(["s1"]);
  });

  it("a closed class opens for nobody", async () => {
    expect(await classForMember(as("ann", "teacher", "north"), "old")).toBeNull();
    expect(await classForMember(as("ada", "admin", "north"), "old")).toBeNull();
  });
});
