// A tutor with more students than one read of the database can name: everyone is there, with their homework, and
// what is given to a full class reaches all of it. Invented rows only.
import { beforeEach, expect, it, vi } from "vitest";
import { SKILLS72 } from "@/lib/skills/ids72";
import { memorySupabase } from "@/test/memory-supabase";

const m = vi.hoisted(() => ({ client: null as unknown }));
vi.mock("server-only", () => ({}));
vi.mock("@/lib/integrations/stripe/client", () => ({ stripe: {} }));
vi.mock("@/lib/supabase/server", () => ({ createAdminClient: () => m.client }));
vi.mock("@/lib/exams/store", () => ({ formNumbers: async () => [1, 2, 3] }));

import { assignPeople } from "./assign";
import { chatMarksOf } from "./chat-marks";
import { finishedSets } from "./finished-sets";
import { giveHomework } from "./give";

type Row = Record<string, unknown>;
const N = 250;
const SKILL = SKILLS72[0].id;
const all = Array.from({ length: N }, (_, i) => i);
const AT = "2027-01-04T18:00:00Z";
let tables: Record<string, Row[]>;

beforeEach(() => {
  tables = {
    users: all.map((i) => ({
      id: `s${i}`,
      clerk_id: `c${i}`,
      first_name: `S${i}`,
      last_name: null,
    })),
    cohort_members: all.map((i) => ({ cohort_id: "class-1", user_id: `s${i}`, left_at: null })),
    quiz_runs: all.map((i) => ({
      id: `r${i}`,
      student_id: `c${i}`,
      scope: `set72:${SKILL}`,
      completed_at: AT,
    })),
    chat_standing: [
      { user_id: "s1", integrity_strikes: 1, paused_at: null, updated_at: AT },
      { user_id: "s240", integrity_strikes: 2, paused_at: AT, updated_at: AT },
    ],
    exam_sittings: [{ student_id: "c249", form: 2 }],
    tutor_homework: all.map((i) => ({
      id: `h${i}`,
      student_user_id: `s${i}`,
      kind: "full_length_test",
      target_id: null,
      exam_form: 1,
      due_on: "2027-01-20",
      status: "assigned",
    })),
  };
  m.client = memorySupabase(tables, { maxIds: 200 }).client;
});

it("every finished set and every chat warning is found", async () => {
  const sets = await finishedSets(
    m.client as never,
    all.map((i) => `c${i}`)
  );
  expect(sets).toHaveLength(N);
  const marks = await chatMarksOf(all.map((i) => ({ id: `s${i}` })) as never);
  expect(marks.map((x) => x.studentId).sort()).toEqual(["s1", "s240"]);
});

it("homework given to a full class reaches all of it, and the exam set before is taken back", async () => {
  const people = await assignPeople({ cohortId: "class-1" });
  expect(people).toHaveLength(N);
  const done = await giveHomework({
    by: "t1",
    to: people.map((p) => ({ id: p.id, clerkId: p.clerk_id })),
    work: { skillIds: [SKILL], examForm: 2, dueOn: "2027-01-22" },
    together: true,
  });
  expect(done).toMatchObject({ given: N });
  const open = tables.tutor_homework.filter((h) => h.status === "assigned");
  expect(open.filter((h) => h.kind === "skill_practice")).toHaveLength(N);
  // one has taken that exam already, and keeps the one they had
  expect(open.filter((h) => h.exam_form === 2)).toHaveLength(N - 1);
  expect(open.filter((h) => h.exam_form === 1).map((h) => h.student_user_id)).toEqual(["s249"]);
});
