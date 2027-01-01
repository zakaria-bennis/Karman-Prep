// The same homework for several of a tutor's own students, sent once (founder, 2026-12-29): each student is
// checked at the press, whoever cannot be given it is named by the page, and a press that arrives twice is
// given once. Run against an in-memory database, so the rows written are the rows checked.
import { beforeEach, describe, expect, it, vi } from "vitest";
import { memorySupabase } from "@/test/memory-supabase";

type Row = Record<string, unknown>;
vi.mock("server-only", () => ({}));
const tables = vi.hoisted(() => ({ current: {} as Record<string, Row[]> }));
vi.mock("@/lib/supabase/server", () => ({
  createAdminClient: () => memorySupabase(tables.current).client,
}));
vi.mock("@/lib/tutor-portal/access", () => ({
  tutorCaller: vi.fn(),
  assignable: vi.fn(),
  teachable: vi.fn(),
  mayTeach: vi.fn(),
  leadsClass: vi.fn(),
}));
vi.mock("@/lib/tutor-portal/student", () => ({ loadStudentView: vi.fn() }));
vi.mock("@/lib/tutor-portal/class", () => ({ loadClassView: vi.fn() }));
vi.mock("@/lib/guarantee/official-start", () => ({ loadOfficialStarts: vi.fn() }));
vi.mock("@/lib/tutor-affiliate/server", () => ({ affiliateDeps: {} }));
vi.mock("@/lib/tutor-affiliate/service", () => ({ resolveAffiliateManagement: vi.fn() }));
vi.mock("@/lib/plans", async (original) => ({
  ...(await original<object>()),
  getPlan: vi.fn(),
}));

import {
  assignable,
  leadsClass,
  mayTeach,
  teachable,
  tutorCaller,
  type TutorCaller,
} from "@/lib/tutor-portal/access";
import { getPlan, PLAN_ENTITLEMENTS } from "@/lib/plans";
import { formOfShown as E } from "@/lib/exams/placement";
import { SKILLS72 } from "@/lib/skills/ids72";
import { actionAssign, actionAssignClass, actionAssignMany } from "./actions";

const tutor: TutorCaller = {
  clerkId: "tutor-clerk",
  userId: "tutor-user",
  role: "tutor",
  kind: "affiliate",
  first: "Daniel",
  name: "Daniel Reed",
  email: "d@example.com",
  readOnly: false,
  zone: "America/Chicago",
};
const DUE = new Date(Date.now() + 3 * 86_400_000).toISOString().slice(0, 10);
const [ONE, TWO] = ["11111111-1111-4111-8111-111111111111", "22222222-2222-4222-8222-222222222222"];
const SKILL = SKILLS72[0].id;
const ALL = ["c-leo", "c-amara", "c-priya"];
const homework = () => tables.current.tutor_homework;
const of = (student: string) => homework().filter((h) => h.student_user_id === student);
const ask = (over: Partial<Parameters<typeof actionAssignMany>[0]> = {}) =>
  actionAssignMany({ studentClerkIds: ALL, skillIds: [SKILL], dueOn: DUE, ...over });

beforeEach(() => {
  vi.clearAllMocks();
  tables.current = {
    users: ["leo", "amara", "priya"].map((n) => ({
      id: `u-${n}`,
      clerk_id: `c-${n}`,
      first_name: n[0].toUpperCase() + n.slice(1),
    })),
    exam_forms: [99, ...Array.from({ length: 20 }, (_, i) => i + 1)].map((form) => ({ form })),
    exam_sittings: [{ student_id: "c-leo", form: E(3) }],
    cohort_members: [
      { cohort_id: ONE, user_id: "u-leo", left_at: null },
      { cohort_id: ONE, user_id: "u-amara", left_at: null },
      { cohort_id: TWO, user_id: "u-leo", left_at: null },
      { cohort_id: TWO, user_id: "u-priya", left_at: null },
    ],
    quiz_runs: [],
    tutor_homework: [],
  };
  vi.mocked(tutorCaller).mockResolvedValue(tutor);
  vi.mocked(assignable).mockImplementation(async (_, ids) => [...ids]);
  vi.mocked(teachable).mockImplementation(async (_, ids) => [...ids]);
  vi.mocked(mayTeach).mockResolvedValue(true);
  vi.mocked(leadsClass).mockResolvedValue(true);
  vi.mocked(getPlan).mockResolvedValue({
    planId: "practice",
    entitlements: PLAN_ENTITLEMENTS.practice,
  } as Awaited<ReturnType<typeof getPlan>>);
});

describe("homework for several students", () => {
  it("gives each of them a row of their own", async () => {
    expect(await ask({ examForm: E(4) })).toMatchObject({
      ok: true,
      value: { given: 3, left: [] },
    });
    for (const id of ["u-leo", "u-amara", "u-priya"])
      expect(of(id).map((h) => h.kind)).toEqual(["full_length_test", "skill_practice"]);
  });

  it("gives it to the others when one left the tutor's list since the page opened", async () => {
    vi.mocked(assignable).mockResolvedValue(["c-leo", "c-priya"]);
    expect(await ask()).toMatchObject({
      ok: true,
      value: { given: 2, left: [{ clerkId: "c-amara", why: "roster" }] },
    });
    expect(of("u-amara")).toHaveLength(0);
    expect(homework()).toHaveLength(2);
  });

  it("gives a student named twice one copy", async () => {
    expect(await ask({ studentClerkIds: ["c-leo", "c-leo"] })).toMatchObject({
      value: { given: 1, left: [] },
    });
    expect(homework()).toHaveLength(1);
  });

  it("gives it once when the same press arrives twice, together or after a lost answer", async () => {
    const send = "33333333-3333-4333-8333-333333333333";
    const both = await Promise.all([ask({ send }), ask({ send })]);
    expect(both.every((r) => r.ok)).toBe(true);
    expect(await ask({ send })).toMatchObject({ ok: true });
    expect(homework()).toHaveLength(3);
  });

  it("does not repeat open work for the same day, and can set it again once it is finished", async () => {
    await ask({ studentClerkIds: ["c-leo"] });
    expect(await ask({ studentClerkIds: ["c-leo", "c-amara"] })).toMatchObject({
      ok: true,
      value: { given: 1, left: [{ clerkId: "c-leo", why: "has" }] },
    });
    homework().forEach((h) => (h.created_at = "2026-01-01T00:00:00Z"));
    tables.current.quiz_runs.push({
      id: "r1",
      student_id: "c-leo",
      scope: `set72:${SKILL}`,
      completed_at: new Date().toISOString(),
    });
    expect(await ask({ studentClerkIds: ["c-leo"] })).toMatchObject({ value: { given: 1 } });
    expect(of("u-leo")).toHaveLength(2);
  });

  it("skips what a student has open for another day, and sets again what is past its day", async () => {
    const day = (n: number) => new Date(Date.now() + n * 86_400_000).toISOString().slice(0, 10);
    const OTHER = SKILLS72[1].id;
    await ask({ studentClerkIds: ["c-leo"], dueOn: day(4) });
    expect(await ask({ studentClerkIds: ["c-leo", "c-amara"], skillIds: [SKILL, OTHER] })).toEqual({
      ok: true,
      value: {
        given: 2,
        got: { [SKILL]: ["c-amara"], [OTHER]: ["c-leo", "c-amara"] },
        left: [{ clerkId: "c-leo", why: "has", piece: SKILL }],
      },
    });
    expect(of("u-leo").filter((h) => h.target_id === SKILL)).toHaveLength(1);
    of("u-leo").forEach((h) => (h.due_on = day(-3)));
    expect(await ask({ studentClerkIds: ["c-leo"] })).toMatchObject({ value: { given: 1 } });
  });

  it("keeps the skill for a student who already took the exam, and says who", async () => {
    expect(await ask({ examForm: E(3) })).toMatchObject({
      ok: true,
      value: { given: 3, left: [{ clerkId: "c-leo", why: "taken" }] },
    });
    expect(of("u-leo").map((h) => h.kind)).toEqual(["skill_practice"]);
  });

  it("holds the exam from a student on Free", async () => {
    vi.mocked(getPlan).mockImplementation(async (id) => {
      const plan = id === "c-priya" ? "free" : "practice";
      return { planId: plan, entitlements: PLAN_ENTITLEMENTS[plan] } as Awaited<
        ReturnType<typeof getPlan>
      >;
    });
    expect(await ask({ skillIds: [], examForm: E(6) })).toMatchObject({
      ok: true,
      value: { given: 2, left: [{ clerkId: "c-priya", why: "plan" }] },
    });
  });

  it("says the plan ended when an outside tutor's has, and not that the students are gone", async () => {
    vi.mocked(assignable).mockResolvedValue([]);
    expect(await ask()).toEqual({
      ok: false,
      error: "Your Tutor affiliate plan isn't active, so homework can't be set.",
    });
    expect(homework()).toHaveLength(0);
  });

  it("refuses nobody, too many, no work, a passed day, and a caller who may not write", async () => {
    expect((await ask({ studentClerkIds: [] })).ok).toBe(false);
    expect((await ask({ studentClerkIds: Array.from({ length: 61 }, (_, i) => `c${i}`) })).ok).toBe(
      false
    );
    expect((await ask({ skillIds: [] })).ok).toBe(false);
    expect((await ask({ skillIds: ["not-a-skill"] })).ok).toBe(false);
    expect((await ask({ dueOn: "2020-01-01" })).ok).toBe(false);
    vi.mocked(tutorCaller).mockResolvedValue({ ...tutor, readOnly: true });
    expect((await ask()).ok).toBe(false);
    vi.mocked(tutorCaller).mockResolvedValue(null);
    expect((await ask()).ok).toBe(false);
    expect(homework()).toHaveLength(0);
  });
});

describe("one student and a class", () => {
  it("gives a student in two classes the same work once", async () => {
    const work = { skillIds: [SKILL], dueOn: DUE };
    expect(await actionAssignClass({ cohortId: ONE, ...work })).toMatchObject({
      value: { given: 2, left: [] },
    });
    expect(await actionAssignClass({ cohortId: TWO, ...work })).toMatchObject({
      ok: true,
      value: { given: 1, left: [{ clerkId: "c-leo", why: "has" }] },
    });
    expect(of("u-leo")).toHaveLength(1);
  });

  it("answers 0 when one student has it already", async () => {
    const work = { studentClerkId: "c-leo", skillIds: [SKILL], dueOn: DUE };
    vi.mocked(tutorCaller).mockResolvedValue({ ...tutor, kind: "staff" });
    expect(await actionAssign(work)).toEqual({ ok: true, value: 1 });
    expect(await actionAssign(work)).toEqual({ ok: true, value: 0 });
    expect(homework()).toHaveLength(1);
    // one of two: the other is given, and the one they had is told
    const OTHER = SKILLS72[1].id;
    expect(await actionAssign({ ...work, skillIds: [SKILL, OTHER] })).toMatchObject({
      ok: true,
      value: 1,
      had: [SKILL],
    });
    expect(homework()).toHaveLength(2);
  });
});
