// A skill a school's teacher gave each student for themselves: Start begins its questions at once, as it does for
// the same work given to a whole class, and never leads to a page with other buttons first. Invented ids only.
import { expect, it, vi } from "vitest";

const school = vi.hoisted(() => ({ rows: [] as unknown[] }));
vi.mock("server-only", () => ({}));
vi.mock("@/lib/school/homework", () => ({
  SEAT_COLUMNS: "id",
  inOpenSchool: () => true,
  listSchoolHomeworkForStudent: async () => school.rows,
}));
vi.mock("@/lib/supabase/server", () => ({
  createAdminClient: () => ({
    from: () => {
      const q: Record<string, unknown> = {
        then: (ok: (r: unknown) => unknown) => Promise.resolve({ data: [], error: null }).then(ok),
      };
      for (const same of "select eq neq like not is in or order limit range gte".split(" "))
        q[same] = () => q;
      return q;
    },
  }),
}));

import { loadStudentHomework } from "./homework";

it("opens over the page while it is to do", async () => {
  const row = {
    id: "a",
    className: "Period 2",
    kind: "skill_practice",
    targetId: "m-percentages",
    title: "Practice: Percentages",
    dueOn: "2027-01-08",
    completedAt: null,
    shared: false,
    questions: 8,
    href: "/dashboard/student?page=library&skill=m-percentages",
  };
  school.rows = [
    { ...row, status: "assigned" },
    { ...row, id: "b", status: "completed", completedAt: "2027-01-02T12:00:00Z" },
  ];
  const { items } = await loadStudentHomework({ userId: "one", clerkId: "clerk-one" });
  const of = (key: string) => items.find((i) => i.key === `school:${key}`)!;
  expect(of("a")).toMatchObject({
    href: null,
    opens: { kind: "set", skillId: "m-percentages", name: "Percentages", section: "Math" },
  });
  expect(of("b").opens).toBeUndefined();
  expect(of("b").href).toBe(row.href);
});
