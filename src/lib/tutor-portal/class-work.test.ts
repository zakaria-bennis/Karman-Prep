// The class's homework as its page lists it: one row for a skill the class has to do, also when a few had it
// already for another day, and a student counts once in it. Invented rows only.
import { beforeEach, expect, it, vi } from "vitest";
import { memorySupabase } from "@/test/memory-supabase";

const m = vi.hoisted(() => ({ db: null as unknown as { client: unknown } }));
vi.mock("server-only", () => ({}));
vi.mock("@/lib/integrations/stripe/client", () => ({ stripe: {} }));
vi.mock("@/lib/supabase/server", () => ({ createAdminClient: () => m.db.client }));
vi.mock("./findings-server", () => ({ classMembersFindings: async () => [] }));

import { loadClassView } from "./class";

const NOW = Date.parse("2027-01-12T18:00:00Z");
const at = (days: number) => new Date(NOW + days * 86_400_000).toISOString();
const KIDS = ["a", "b", "c"];
const set = (who: string, due_on: string, status = "assigned") => ({
  id: `${who}-${due_on}-${status}`,
  student_user_id: who,
  assigned_by_user_id: "t",
  title: "Percentages",
  kind: "skill_practice",
  target_id: "m-percentages",
  due_on,
  status,
  created_at: at(-1),
  completed_at: null,
});
let homework: ReturnType<typeof set>[];
beforeEach(() => {
  homework = [];
  m.db = memorySupabase({
    cohorts: [{ id: "k", name: "Tuesday", status: "active" }],
    cohort_members: KIDS.map((user_id) => ({
      cohort_id: "k",
      user_id,
      joined_at: at(-60),
      left_at: null,
    })),
    users: KIDS.map((id) => ({ id, clerk_id: `c_${id}`, role: "student", first_name: id })),
    sessions: [],
    get tutor_homework() {
      return homework;
    },
  } as never);
});
const work = async () => (await loadClassView("k", "t", NOW))!.work;

it("is one row for a skill some had already for another day, due when most have it", async () => {
  homework = [
    set("a", "2027-01-16"),
    set("b", "2027-01-16"),
    set("a", "2027-01-17"),
    set("b", "2027-01-17"),
    set("c", "2027-01-17", "completed"),
  ];
  expect(await work()).toEqual([{ title: "Percentages", dueOn: "2027-01-17", done: 1, of: 3 }]);
});

it("keeps what is past apart from the same skill set again", async () => {
  homework = [...KIDS.map((k) => set(k, "2027-01-05")), ...KIDS.map((k) => set(k, "2027-01-17"))];
  expect((await work()).map((w) => w.dueOn).sort()).toEqual(["2027-01-05", "2027-01-17"]);
});
