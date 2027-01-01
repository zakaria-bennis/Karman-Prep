// Assign, pressed twice at the same moment: one homework for each class, and another choice is another one.
import { beforeEach, expect, it, vi } from "vitest";

vi.mock("server-only", () => ({}));
vi.mock("next/cache", () => ({ revalidatePath: vi.fn() }));
const CLASSES = ["11111111-1111-4111-8111-111111111111", "22222222-2222-4222-8222-222222222222"];
vi.mock("@/lib/school/access", () => ({
  VIEWING_AS: "",
  requireSchoolContext: async () => ({
    viewer: { userId: "me" },
    school: { id: "school-1" },
    role: "teacher",
    readOnly: false,
  }),
  visibleClasses: async () => CLASSES.map((id) => ({ id, name: "Period 3" })),
}));
vi.mock("@/lib/school/class-questions", () => ({ questionsForClass: async () => ["q1"] }));
const made: { id?: string; class_id: string }[] = [];
vi.mock("@/lib/school/db", () => ({
  untypedAdmin: () => ({
    from: () => {
      const q: Record<string, unknown> = {};
      for (const m of ["select", "in", "not", "order", "limit"]) q[m] = () => q;
      q.then = (ok: (v: unknown) => unknown) => ok({ data: [], error: null });
      q.insert = async (rows: typeof made) => {
        if (rows.some((r) => r.id && made.some((m) => m.id === r.id)))
          return { error: { code: "23505", message: "duplicate" } };
        made.push(...rows);
        return { error: null };
      };
      return q;
    },
  }),
}));
const { assignWork } = await import("./actions");

const work = {
  press: "77777777-7777-4777-8777-777777777777",
  classIds: CLASSES,
  kind: "skill_practice" as const,
  targetId: "m-linear-functions",
  dueOn: new Date(Date.now() + 5 * 86_400_000).toISOString().slice(0, 10),
};
beforeEach(() => void (made.length = 0));

it("makes one homework for each class, and both presses are answered as done", async () => {
  const both = await Promise.all([assignWork(work), assignWork(work)]);
  expect(both.map((r) => r.ok)).toEqual([true, true]);
  expect(made.map((r) => r.class_id)).toEqual(CLASSES);
});

it("makes another for another sheet, and for another choice on the same one", async () => {
  await assignWork(work);
  await assignWork({ ...work, press: "88888888-8888-4888-8888-888888888888" });
  await assignWork({ ...work, personalized: true });
  expect(made).toHaveLength(6);
});
