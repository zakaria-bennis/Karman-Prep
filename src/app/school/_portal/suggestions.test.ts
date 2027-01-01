// One suggestion for a class: what Today says to teach opens Assign and Practice in class too, also while
// homework on it is out.
import { expect, it, vi } from "vitest";

vi.mock("server-only", () => ({}));
vi.mock("@/lib/school/access", () => ({}));
vi.mock("@/lib/school/roster", () => ({}));
vi.mock("@/lib/supabase/server", () => ({ createAdminClient: () => ({}) }));
import { lessonFor } from "@/lib/school/teach";
import { suggestionsFor } from "./load";

const NOW = new Date("2026-12-18T18:00:00Z");
const LINEAR = "m-linear-functions";

it("leads with Today's skill, with its homework out or not", () => {
  const missed = Array.from({ length: 4 }, () => ({
    skillId: LINEAR,
    correct: false,
    at: "2026-12-17T18:00:00Z",
  }));
  const students = ["a", "b", "c", "d"].map((userId) => ({ userId, domains: [] }));
  const answers = new Map(students.map((x) => [x.userId, missed]));
  const lesson = lessonFor([...answers.values()] as never, NOW);
  expect(lesson).toMatchObject({ state: "teach", skillId: LINEAR });
  const out = { kind: "skill_practice", target_id: LINEAR, due_on: "2026-12-20" };
  for (const assignments of [[], [{ ...out, student_user_ids: null }]]) {
    const found = suggestionsFor({ students, assignments } as never, { answers } as never, NOW);
    expect(found[0]).toMatchObject({ skillId: LINEAR, miss: 4 });
    expect(found.filter((x) => x.skillId === LINEAR)).toHaveLength(1);
  }
});
