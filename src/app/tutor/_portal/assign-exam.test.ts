// Assigning an exam (founder, 2026-12-19): to one student or a whole class, any of the twenty. What
// is refused, what is saved, and that an earlier open choice is taken back. Run against an in-memory
// database, so the rows written are the rows checked.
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
  mayTeach: vi.fn(),
  teachable: vi.fn(),
  leadsClass: vi.fn(),
  ownsBooking: vi.fn(),
}));
vi.mock("@/lib/tutor-portal/student", () => ({ loadStudentView: vi.fn() }));
vi.mock("@/lib/tutor-portal/class", () => ({ loadClassView: vi.fn() }));
vi.mock("@/lib/portal/student-summary", () => ({ loadStudentSummary: vi.fn() }));
vi.mock("@/lib/guarantee/official-start", () => ({ loadOfficialStarts: vi.fn() }));
vi.mock("@/lib/tutor-affiliate/server", () => ({ affiliateDeps: {} }));
vi.mock("@/lib/tutor-affiliate/service", () => ({ resolveAffiliateManagement: vi.fn() }));
vi.mock("@/lib/plans", async (original) => ({
  ...(await original<object>()),
  getPlan: vi.fn(),
}));

import { leadsClass, mayTeach, tutorCaller, type TutorCaller } from "@/lib/tutor-portal/access";
import { resolveAffiliateManagement } from "@/lib/tutor-affiliate/service";
import { getPlan, PLAN_ENTITLEMENTS } from "@/lib/plans";
import { formOfShown as E } from "@/lib/exams/placement";
import { actionAssign, actionAssignClass } from "./actions";

const tutor: TutorCaller = {
  clerkId: "tutor-clerk",
  userId: "tutor-user",
  role: "tutor",
  kind: "staff",
  first: "Daniel",
  name: "Daniel Reed",
  email: "d@example.com",
  readOnly: false,
  zone: "America/Chicago",
};
const DUE = new Date(Date.now() + 3 * 86_400_000).toISOString().slice(0, 10);
const COHORT = "11111111-1111-4111-8111-111111111111";
const homework = () => tables.current.tutor_homework;
const open = (student: string) =>
  homework().filter((h) => h.student_user_id === student && h.status === "assigned");

beforeEach(() => {
  vi.clearAllMocks();
  tables.current = {
    users: [
      { id: "u-leo", clerk_id: "c-leo", first_name: "Leo" },
      { id: "u-amara", clerk_id: "c-amara", first_name: "Amara" },
    ],
    exam_forms: [99, ...Array.from({ length: 20 }, (_, i) => i + 1)].map((form) => ({ form })),
    exam_sittings: [{ student_id: "c-leo", form: E(3) }],
    cohort_members: [
      { cohort_id: COHORT, user_id: "u-leo", left_at: null },
      { cohort_id: COHORT, user_id: "u-amara", left_at: null },
    ],
    tutor_homework: [],
  };
  vi.mocked(tutorCaller).mockResolvedValue(tutor);
  vi.mocked(mayTeach).mockResolvedValue(true);
  vi.mocked(leadsClass).mockResolvedValue(true);
  vi.mocked(getPlan).mockResolvedValue({
    planId: "cohort",
    entitlements: PLAN_ENTITLEMENTS.cohort,
  } as Awaited<ReturnType<typeof getPlan>>);
});

describe("an exam for one student", () => {
  const ask = (shown: number, skillIds: string[] = []) =>
    actionAssign({ studentClerkId: "c-leo", skillIds, examForm: E(shown), dueOn: DUE });

  it("saves the exam by its stored form, named by the number shown", async () => {
    expect(await ask(17)).toEqual({ ok: true, value: 1 });
    expect(open("u-leo")).toMatchObject([
      {
        kind: "full_length_test",
        target_id: null,
        exam_form: E(17),
        title: "Full-length exam 17",
        due_on: DUE,
        assigned_by_user_id: "tutor-user",
      },
    ]);
  });

  it("takes back the earlier choice, so one exam is chosen at a time", async () => {
    await ask(17);
    await ask(9);
    expect(open("u-leo").map((h) => h.exam_form)).toEqual([E(9)]);
    expect(homework().filter((h) => h.status === "cancelled")).toHaveLength(1);
  });

  it("keeps an exam a Karman tutor set when an outside tutor assigns one, until it is taken", async () => {
    tables.current.users.push(
      { id: "tutor-user", clerk_id: "tutor-clerk", role: "tutor" },
      { id: "out-user", clerk_id: "out-clerk", role: "affiliate_tutor" }
    );
    await ask(17);
    vi.mocked(tutorCaller).mockResolvedValue({
      ...tutor,
      clerkId: "out-clerk",
      userId: "out-user",
      role: "affiliate_tutor",
      kind: "affiliate",
    });
    vi.mocked(resolveAffiliateManagement).mockResolvedValue({
      allowed: true,
      capabilities: new Set(["assign"]),
    } as never);
    expect(await ask(9)).toEqual({
      ok: false,
      error: "Leo already has an exam from their Karman tutor to take first.",
    });
    expect(open("u-leo").map((h) => h.exam_form)).toEqual([E(17)]);
    tables.current.exam_sittings.push({ student_id: "c-leo", form: E(17) });
    expect(await ask(9)).toMatchObject({ ok: true });
    // their own choice they may change
    expect(await ask(10)).toMatchObject({ ok: true });
    expect(open("u-leo").map((h) => h.exam_form)).toEqual([E(10)]);
  });

  it("refuses an exam already taken, and says which", async () => {
    expect(await ask(3)).toEqual({ ok: false, error: "Leo has already taken Exam 3." });
    expect(homework()).toHaveLength(0);
  });

  it("refuses an exam beyond the student's plan", async () => {
    const on = (planId: "practice" | "free") =>
      vi.mocked(getPlan).mockResolvedValue({
        planId,
        entitlements: PLAN_ENTITLEMENTS[planId],
      } as Awaited<ReturnType<typeof getPlan>>);
    // Pro from a tutor's code opens them all (founder, 2026-12-22); Free has only the placement exam
    on("practice");
    expect(await ask(6)).toMatchObject({ ok: true });
    on("free");
    expect(await ask(6)).toEqual({ ok: false, error: "Leo's plan doesn't include Exam 6." });
  });

  it("refuses the placement exam, an exam that does not exist, and nothing at all", async () => {
    for (const examForm of [99, 0, 55])
      expect(
        (await actionAssign({ studentClerkId: "c-leo", skillIds: [], examForm, dueOn: DUE })).ok
      ).toBe(false);
    expect((await actionAssign({ studentClerkId: "c-leo", skillIds: [], dueOn: DUE })).ok).toBe(
      false
    );
    expect(homework()).toHaveLength(0);
  });

  it("refuses a student who is not this tutor's", async () => {
    vi.mocked(mayTeach).mockResolvedValue(false);
    expect((await ask(17)).ok).toBe(false);
    expect(homework()).toHaveLength(0);
  });

  it("refuses while an admin is only viewing as the tutor", async () => {
    vi.mocked(tutorCaller).mockResolvedValue({ ...tutor, readOnly: true });
    expect((await ask(17)).ok).toBe(false);
    expect(homework()).toHaveLength(0);
  });
});

describe("an exam for the whole class", () => {
  const ask = (shown: number) =>
    actionAssignClass({ cohortId: COHORT, skillIds: [], examForm: E(shown), dueOn: DUE });

  it("gives every student the same exam", async () => {
    expect(await ask(4)).toMatchObject({ ok: true, value: { given: 2, left: [] } });
    expect(open("u-leo").map((h) => h.exam_form)).toEqual([E(4)]);
    expect(open("u-amara").map((h) => h.exam_form)).toEqual([E(4)]);
  });

  it("leaves out a student who already took it", async () => {
    expect(await ask(3)).toMatchObject({
      ok: true,
      value: { given: 1, left: [{ clerkId: "c-leo", why: "taken" }] },
    });
    expect(open("u-leo")).toHaveLength(0);
    expect(open("u-amara").map((h) => h.exam_form)).toEqual([E(3)]);
  });

  it("refuses when everyone already took it", async () => {
    tables.current.exam_sittings.push({ student_id: "c-amara", form: E(3) });
    expect(await ask(3)).toEqual({
      ok: false,
      error: "Everyone in this class has taken Exam 3.",
    });
  });

  it("refuses a class this tutor does not lead", async () => {
    vi.mocked(leadsClass).mockResolvedValue(false);
    expect((await ask(4)).ok).toBe(false);
    expect(homework()).toHaveLength(0);
  });
});
