// Homework on one of the skills ticks itself off for a student with a very long history. The
// database gives at most 1,000 rows a read. Invented ids only.
import { expect, it, vi } from "vitest";

const db = vi.hoisted(() => ({ tables: {} as Record<string, object[]> }));
vi.mock("server-only", () => ({}));
vi.mock("@/lib/school/homework", () => ({
  SEAT_COLUMNS: "id",
  inOpenSchool: () => true,
  listSchoolHomeworkForStudent: async () => [],
}));
vi.mock("@/lib/supabase/server", () => ({
  createAdminClient: () => ({
    from: (table: string) => {
      let [from, to] = [0, 999];
      const q: Record<string, unknown> = {
        limit: (n: number) => ((to = Math.min(to, n - 1)), q),
        range: (a: number, b: number) => (([from, to] = [a, Math.min(b, a + 999)]), q),
        then: (ok: (r: unknown) => unknown) =>
          Promise.resolve({
            data: (db.tables[table] ?? []).slice(from, to + 1),
            error: null,
          }).then(ok),
      };
      for (const same of ["select", "eq", "neq", "like", "not", "is", "in", "or", "order"])
        q[same] = () => q;
      return q;
    },
  }),
}));

import { SKILLS72 } from "@/lib/skills/ids72";
import { loadStudentHomework } from "./homework";

it("a set finished after more than a thousand others still ticks its homework off", async () => {
  const [asked, other] = [SKILLS72[0].id, SKILLS72[1].id];
  const run = (skill: string, completed_at: string) => ({
    student_id: "clerk",
    scope: `set72:${skill}`,
    completed_at,
  });
  db.tables = {
    users: [
      {
        tutor_homework: [
          {
            id: "hw-1",
            kind: "skill_practice",
            target_id: asked,
            title: "Practice",
            due_on: "2026-12-28",
            status: "assigned",
            completed_at: null,
            created_at: "2026-12-20T12:00:00Z",
          },
        ],
      },
    ],
    quiz_runs: [
      ...Array.from({ length: 1100 }, () => run(other, "2026-12-01T12:00:00Z")),
      run(asked, "2026-12-21T12:00:00Z"),
    ],
  };
  const { items } = await loadStudentHomework(
    { userId: "user", clerkId: "clerk" },
    { nowMs: Date.parse("2026-12-22T12:00:00Z") }
  );
  expect(items.find((i) => i.key === "tutor:hw-1")?.state).toBe("done");
  // and it says as many questions as the set asks
  expect(items.find((i) => i.key === "tutor:hw-1")?.size).toEqual({ questions: 8 });
});
