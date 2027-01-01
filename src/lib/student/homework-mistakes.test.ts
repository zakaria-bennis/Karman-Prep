// A mistake set a tutor gave, in the student's Homework: its size is what is still to fix, up to twenty, and it is
// done once its row is marked (src/lib/play/server/mistake-homework.ts). Invented ids only.
import { beforeEach, expect, it, vi } from "vitest";
import { memorySupabase } from "@/test/memory-supabase";
import { SKILLS72 } from "@/lib/skills/ids72";

const m = vi.hoisted(() => ({ tables: {} as Record<string, object[]>, count: vi.fn() }));
vi.mock("server-only", () => ({}));
vi.mock("@/lib/school/homework", () => ({
  SEAT_COLUMNS: "id",
  inOpenSchool: () => true,
  listSchoolHomeworkForStudent: async () => [],
}));
vi.mock("@/lib/play/server/mistake-homework", () => ({ countMistakes: m.count }));
vi.mock("@/lib/supabase/server", () => ({
  createAdminClient: () => memorySupabase(m.tables as never).client,
}));

import { loadStudentHomework } from "./homework";

const SKILL = SKILLS72[0];
const row = (id: string, over = {}) => ({
  id,
  student_user_id: "u1",
  assigned_by_user_id: "t",
  kind: "mistake_set",
  target_id: "mixed",
  title: "Mistake set",
  note: null,
  due_on: "2026-12-31",
  status: "assigned",
  completed_at: null,
  created_at: "2026-12-29T00:00:00Z",
  ...over,
});
const load = async () =>
  (
    await loadStudentHomework(
      { userId: "u1", clerkId: "c1" },
      { nowMs: Date.parse("2026-12-29T18:00:00Z") }
    )
  ).items;

beforeEach(() => {
  vi.spyOn(console, "error").mockImplementation(() => {});
  m.count.mockReset().mockResolvedValue({ all: 34, skills: { [SKILL.id]: 1 } });
  m.tables = { users: [{ id: "u1", clerk_id: "c1" }], tutor_homework: [] };
});

it("shows up to twenty, one skill's own number, and a done one as done", async () => {
  m.tables.tutor_homework = [
    row("mix"),
    row("one", { target_id: SKILL.id, title: `Mistake set: ${SKILL.name}` }),
    row("done", { status: "completed", completed_at: "2026-12-29T10:00:00Z" }),
  ];
  const by = Object.fromEntries((await load()).map((i) => [i.mistakes, i]));
  expect(by.mix).toMatchObject({ size: { questions: 20 }, state: "open", dueOn: "2026-12-31" });
  expect(by.one).toMatchObject({ size: { questions: 1 }, title: `Mistake set: ${SKILL.name}` });
  expect(by.done).toMatchObject({ size: null, state: "done" });
});

it("is still listed when the mistakes could not be counted, or all are fixed", async () => {
  m.tables.tutor_homework = [row("mix")];
  m.count.mockRejectedValueOnce(new Error("down"));
  expect(await load()).toMatchObject([{ title: "Mistake set", size: null, state: "open" }]);
  m.count.mockResolvedValueOnce({ all: 0, skills: {} });
  expect(await load()).toMatchObject([{ size: null, state: "open" }]);
});

it("counts nothing for a student without one open", async () => {
  m.tables.tutor_homework = [row("x", { kind: "full_length_test", target_id: null })];
  await load();
  expect(m.count).not.toHaveBeenCalled();
});
