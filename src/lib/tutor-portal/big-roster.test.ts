// A tutor with more students than one read of the database can name: everyone is there, with their homework, and
// what is given to a full class reaches all of it. Invented rows only.
import { beforeEach, expect, it, vi } from "vitest";
import { SKILLS72 } from "@/lib/skills/ids72";
import { memorySupabase } from "@/test/memory-supabase";

const m = vi.hoisted(() => ({ client: null as unknown }));
vi.mock("server-only", () => ({}));
vi.mock("@/lib/integrations/stripe/client", () => ({ stripe: {} }));
vi.mock("@/lib/supabase/server", () => ({ createAdminClient: () => m.client }));
vi.mock("@/lib/supabase/queries/tutor", () => ({
  fetchTutorScope: async () => ({
    cohorts: [{ id: "class-1", name: "Tuesday", status: "active" }],
    studentClerkIds: all.map((i) => `c${i}`),
    tutorUserId: "t1",
  }),
}));
vi.mock("@/lib/tutor-affiliate/server", () => ({ affiliateDeps: {} }));
vi.mock("@/lib/tutor-pay/setting", () => ({ payNeedsApproval: async () => false }));
vi.mock("./findings-server", () => ({ classMembersFindings: async () => [] }));
vi.mock("@/lib/exams/store", () => ({ formNumbers: async () => [1, 2, 3] }));

import { assignPeople } from "./assign";
import { chatMarksOf } from "./chat-marks";
import { familiesOf } from "@/lib/tutor-parent/server";
import { loadClassView } from "./class";
import { loadTutorData } from "./load";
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

it("the portal opens, with everyone, their homework, their flags and every session's pay", async () => {
  Object.assign(tables, {
    cohorts: [{ id: "class-1", name: "Tuesday", status: "active" }],
    flagged_questions: all.map((i) => ({
      id: `f${i}`,
      question_id: "q1",
      student_id: `c${i}`,
      flag_note: null,
      resolved: false,
      node_id: "n",
      created_at: new Date(Date.parse(AT) + i * 60_000).toISOString(),
    })),
    sessions: Array.from({ length: 1100 }, (_, i) => ({
      id: `p${i}`,
      tutor_id: "t1",
      cohort_id: null,
      status: "completed",
      scheduled_start: AT,
      recap_email_sent: true,
      payout_status: "pending",
      payout_amount: 50,
      tutor_hours: 1,
      pay_held_at: null,
      pay_approved_at: null,
    })),
  });
  const data = await loadTutorData(
    {
      clerkId: "c_t1",
      userId: "t1",
      role: "tutor",
      kind: "staff",
      first: "Tutor",
      name: "Tutor",
      email: null,
      readOnly: false,
      zone: "America/Chicago",
    },
    Date.parse(AT)
  );
  expect(data.students).toHaveLength(N);
  expect(data.students.every((s) => s.homeworkOpen === 1 && s.flags === 1)).toBe(true);
  // the newest hundred, whoever they are from
  expect(data.flags).toHaveLength(100);
  expect(data.flags[0].id).toBe("f249");
  expect(data.pay?.rows).toHaveLength(1100);
  const view = await loadClassView("class-1", "t1", Date.parse(AT));
  expect(view?.members).toHaveLength(N);
});

it("the tutor sees every parent", async () => {
  Object.assign(tables, {
    cohorts: [{ id: "class-1", tutor_user_id: "t1" }],
    parent_student_links: all.map((i) => ({ parent_user_id: `p${i}`, student_user_id: `s${i}` })),
  });
  tables.users.push(...all.map((i) => ({ id: `p${i}`, first_name: `P${i}`, last_name: null })));
  const list = all.map((i) => ({ id: `s${i}`, first: `S${i}`, name: `S${i}` }));
  expect(await familiesOf("t1", list, m.client as never)).toHaveLength(N);
});
