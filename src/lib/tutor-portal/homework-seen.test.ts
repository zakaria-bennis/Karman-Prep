// A student with an outside tutor and a Karman tutor: each screen shows the outside tutor the homework they set and what
// the student began by themselves, and the Karman tutor all of it. Made-up people.
import { beforeEach, expect, it, vi } from "vitest";
import { memorySupabase } from "@/test/memory-supabase";

const m = vi.hoisted(() => ({ client: null as unknown }));
vi.mock("server-only", () => ({}));
vi.mock("@/lib/supabase/server", () => ({ createAdminClient: () => m.client }));
vi.mock("@/lib/portal/student-summary", () => ({
  loadStudentSummary: async () => ({ data: { student: { days: 0, sittings: [] } }, weakest: [] }),
}));
vi.mock("./findings-server", () => ({ loadFindings: async () => null }));
vi.mock("./flagged", () => ({ loadFlagged: async () => [] }));
vi.mock("./finished-sets", () => ({ finishedSets: async () => [] }));
vi.mock("./assign-read", () => ({
  examsOf: async () => new Map([["c-leo", { taken: [], last: null }]]),
  weakestOf: async () => new Map(),
}));
vi.mock("@/lib/guarantee/official-start", () => ({ loadOfficialStarts: async () => new Map() }));
vi.mock("@/lib/plans/many", () => ({ getPlans: async () => null }));
vi.mock("@/lib/exams/store", () => ({ formNumbers: async () => [1, 2] }));
vi.mock("@/lib/student/sat-dates", () => ({ readSatDates: async () => null }));
vi.mock("./own-sessions", () => ({ ownSessions: async () => [], zoomFor: vi.fn() }));

import { SKILLS72 } from "@/lib/skills/ids72";
import type { TutorCaller } from "./access";
import { loadAssignView } from "./assign";
import { loadHomeworkList } from "./homework-list-server";
import { loadStudentView } from "./student";

const leo = { id: "leo", clerk_id: "c-leo", first_name: "Leo", last_name: "Martinez" };
const caller = (kind: "affiliate" | "staff", userId: string) =>
  ({
    kind,
    userId,
    clerkId: `c-${userId}`,
    role: kind === "staff" ? "tutor" : "affiliate_tutor",
    zone: "America/Chicago",
  }) as TutorCaller;
const priya = caller("affiliate", "priya");
const dana = caller("staff", "dana");

const work = (by: string) => ({
  id: `h-${by}`,
  student_user_id: "leo",
  assigned_by_user_id: by,
  title: `Set by ${by}`,
  kind: "practice",
  target_id: null,
  exam_form: null,
  due_on: "2027-02-01",
  status: "assigned",
  completed_at: null,
  created_at: "2027-01-01T00:00:00Z",
});

beforeEach(() => {
  m.client = memorySupabase({
    users: [leo],
    tutor_homework: ["priya", "dana", "leo"].map(work),
  }).client;
});

const THEIRS = ["Set by leo", "Set by priya"];
const ALL = ["Set by dana", ...THEIRS];

it("on the student's page", async () => {
  const titles = async (c: TutorCaller) =>
    (await loadStudentView(c, "c-leo"))!.homework.map((h) => h.title).sort();
  expect(await titles(priya)).toEqual(THEIRS);
  expect(await titles(dana)).toEqual(ALL);
});

it("on the Homework page", async () => {
  const titles = async (c: TutorCaller) =>
    JSON.stringify(await loadHomeworkList(c, ["c-leo"]))
      .match(/Set by \w+/g)
      ?.sort();
  expect(await titles(priya)).toEqual(THEIRS);
  expect(await titles(dana)).toEqual(ALL);
});

it("where homework is set", async () => {
  const titles = async (c: TutorCaller) =>
    (await loadAssignView(c, [leo], false)).students[0].open.map((h) => h.title).sort();
  expect(await titles(priya)).toEqual(THEIRS);
  expect(await titles(dana)).toEqual(ALL);
});

it("says which skill a piece is, so it is not set twice", async () => {
  const id = SKILLS72[3].id;
  const set = { ...work("priya"), kind: "skill_practice", target_id: id };
  const exam = { ...work("leo"), kind: "full_length_test", exam_form: 1 };
  m.client = memorySupabase({ users: [leo], tutor_homework: [set, exam] }).client;
  const [{ open }] = (await loadAssignView(priya, [leo], false)).students;
  expect(open.map((h) => [h.id, h.skillId])).toEqual([
    ["h-leo", undefined],
    ["h-priya", id],
  ]);
});
