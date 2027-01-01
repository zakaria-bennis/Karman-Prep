// Two administrators who take each other's place away in the same moment: the school keeps one.
import { beforeEach, expect, it, vi } from "vitest";

vi.mock("server-only", () => ({}));
vi.mock("next/cache", () => ({ revalidatePath: vi.fn() }));
vi.mock("next/navigation", () => ({ redirect: vi.fn() }));

const A = "11111111-1111-4111-8111-111111111111";
const B = "22222222-2222-4222-8222-222222222222";
const members = new Map<string, string>();
const as = vi.hoisted(() => ({ id: "" }));

vi.mock("@/lib/school/access", () => ({
  VIEWING_AS: "",
  requireSchoolContext: async () => ({
    viewer: { userId: as.id, clerkId: as.id, firstName: "T", email: "t@school.test" },
    school: { id: "school-1", name: "Lakeview", until: "2099-08-31", paid: false },
    role: "admin",
    readOnly: false,
  }),
}));
vi.mock("@/lib/school/teachers", () => ({
  isMember: async (_: string, id: string) => members.has(id),
}));
vi.mock("@/lib/school/member-news", () => ({
  tellHanded: async () => {},
  tellRole: async () => {},
  tellRemoved: async () => {},
}));

const pause = () => new Promise((r) => setTimeout(r, 1));
vi.mock("@/lib/school/db", () => ({
  untypedAdmin: () => ({
    from: () => {
      let role = "";
      let set: string | null = null;
      let user = "";
      const q = {
        select: () => q,
        limit: () => q,
        update: (v: { role: string }) => ((set = v.role), q),
        upsert: async (v: { user_id: string; role: string }) => (
          members.set(v.user_id, v.role),
          { error: null }
        ),
        eq: (k: string, v: string) => {
          if (k === "role") role = v;
          if (k === "user_id") user = v;
          return q;
        },
        then: (ok: (v: unknown) => unknown) =>
          pause().then(() => {
            if (set) members.set(user, set);
            const found = [...members]
              .filter(([id, r]) => (role ? r === role : id === user))
              .map(([id]) => ({ user_id: id }));
            return ok({ data: found, error: null });
          }),
      };
      return q;
    },
  }),
}));

import { changeRole } from "./admin-actions";

beforeEach(() => {
  members.clear();
  members.set(A, "admin").set(B, "admin");
});
const admins = () => [...members].filter(([, r]) => r === "admin").length;
const demote = (me: string, them: string) => {
  as.id = me;
  return changeRole({ userId: them, role: "teacher" });
};

it("each makes the other a teacher at once, and an administrator is left", async () => {
  const answers = await Promise.all([demote(A, B), demote(B, A)]);
  expect(admins()).toBeGreaterThan(0);
  // whoever kept a place, neither is told that the other lost it
  const meanwhile = "Someone changed the roles at the same moment. Look at the list again.";
  expect(answers).toEqual([
    { ok: false, message: meanwhile },
    { ok: false, message: meanwhile },
  ]);
});

it("one after the other, only the one asked for changes", async () => {
  await demote(A, B);
  expect([...members]).toEqual([
    [A, "admin"],
    [B, "teacher"],
  ]);
});
