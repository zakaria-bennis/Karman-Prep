// A mistake set as homework, the tutor's side (founder, 2026-12-29: "Mix, or one skill"): who is given one, who has
// no mistakes to fix, and how many each has before it is sent. Run against an in-memory database.
import { beforeEach, describe, expect, it, vi } from "vitest";
import { memorySupabase } from "@/test/memory-supabase";
import type { MistakeCount } from "@/lib/play/mistake-homework";

type Row = Record<string, unknown>;
vi.mock("server-only", () => ({}));
const m = vi.hoisted(() => ({
  tables: {} as Record<string, Row[]>,
  counts: {} as Record<string, unknown>,
  fails: false,
}));
vi.mock("@/lib/supabase/server", () => ({
  createAdminClient: () => memorySupabase(m.tables).client,
}));
vi.mock("@/lib/tutor-portal/access", () => ({
  tutorCaller: vi.fn(),
  assignable: vi.fn(async (_: unknown, ids: string[]) => ids),
  teachable: vi.fn(async (_: unknown, ids: string[]) => ids),
  mayTeach: vi.fn(async () => true),
  leadsClass: vi.fn(async () => true),
}));
vi.mock("@/lib/play/server/mistake-homework", () => ({
  countMistakesOf: async (ids: string[]) => {
    if (m.fails) throw new Error("down");
    return new Map(ids.map((id) => [id, m.counts[id]]));
  },
}));
vi.mock("@/lib/tutor-portal/student", () => ({ loadStudentView: vi.fn() }));
vi.mock("@/lib/tutor-portal/class", () => ({ loadClassView: vi.fn() }));
vi.mock("@/lib/portal/student-summary", () => ({ loadStudentSummary: vi.fn() }));
vi.mock("@/lib/guarantee/official-start", () => ({ loadOfficialStarts: vi.fn() }));
vi.mock("@/lib/tutor-affiliate/server", () => ({ affiliateDeps: {} }));
vi.mock("@/lib/tutor-affiliate/service", () => ({ resolveAffiliateManagement: vi.fn() }));

import { leadsClass, teachable, tutorCaller, type TutorCaller } from "@/lib/tutor-portal/access";
import { SKILLS72 } from "@/lib/skills/ids72";
import { actionAssign, actionAssignClass, actionAssignMany, actionMistakeCounts } from "./actions";

const DUE = new Date(Date.now() + 3 * 86_400_000).toISOString().slice(0, 10);
const COHORT = "11111111-1111-4111-8111-111111111111";
const [SKILL, OTHER] = SKILLS72;
const has = (all: number, skills: Record<string, number> = {}): MistakeCount => ({ all, skills });
const homework = () => m.tables.tutor_homework;
const work = { skillIds: [], dueOn: DUE };

beforeEach(() => {
  vi.clearAllMocks();
  vi.spyOn(console, "error").mockImplementation(() => {});
  m.fails = false;
  m.counts = {
    "c-leo": has(34, { [SKILL.id]: 5 }),
    "c-amara": has(1, { [OTHER.id]: 1 }),
    "c-priya": has(0),
  };
  m.tables = {
    users: ["leo", "amara", "priya"].map((n) => ({
      id: `u-${n}`,
      clerk_id: `c-${n}`,
      first_name: n[0].toUpperCase() + n.slice(1),
    })),
    cohort_members: ["leo", "amara", "priya"].map((n) => ({
      cohort_id: COHORT,
      user_id: `u-${n}`,
      left_at: null,
    })),
    quiz_runs: [],
    tutor_homework: [],
  };
  vi.mocked(tutorCaller).mockResolvedValue({
    clerkId: "tutor-clerk",
    userId: "tutor-user",
    kind: "staff",
    role: "tutor",
    readOnly: false,
    zone: "America/Chicago",
  } as TutorCaller);
});

describe("giving a mistake set", () => {
  it("gives one student a mix, with no questions chosen yet", async () => {
    expect(await actionAssign({ studentClerkId: "c-leo", mistakes: "mixed", ...work })).toEqual({
      ok: true,
      value: 1,
    });
    expect(homework()).toMatchObject([
      { kind: "mistake_set", target_id: "mixed", title: "Mistake set", exam_form: null },
    ]);
  });

  it("names the skill of a set limited to one", async () => {
    await actionAssign({ studentClerkId: "c-leo", mistakes: SKILL.id, ...work });
    expect(homework()).toMatchObject([
      { kind: "mistake_set", target_id: SKILL.id, title: `Mistake set: ${SKILL.name}` },
    ]);
  });

  it("gives nothing to a student with none, and says so", async () => {
    expect(await actionAssign({ studentClerkId: "c-priya", mistakes: "mixed", ...work })).toEqual({
      ok: false,
      error: "Priya has no mistakes to fix.",
    });
    expect(await actionAssign({ studentClerkId: "c-leo", mistakes: OTHER.id, ...work })).toEqual({
      ok: false,
      error: `Leo has no mistakes in ${OTHER.name}.`,
    });
    expect(homework()).toHaveLength(0);
  });

  it("gives several the set, one mistake or many, and tells the one with none apart", async () => {
    const ids = ["c-leo", "c-amara", "c-priya"];
    const left = { given: 2, left: [{ clerkId: "c-priya", why: "none" }] };
    expect(
      await actionAssignMany({ studentClerkIds: ids, mistakes: "mixed", ...work })
    ).toMatchObject({
      ok: true,
      value: left,
    });
    m.tables.tutor_homework = [];
    expect(await actionAssignClass({ cohortId: COHORT, mistakes: "mixed", ...work })).toMatchObject(
      {
        ok: true,
        value: left,
      }
    );
    expect(homework().map((h) => h.student_user_id)).toEqual(["u-leo", "u-amara"]);
  });

  it("says who got each piece when a student with no mistakes still gets the exam", async () => {
    const got = await actionAssignClass({
      cohortId: COHORT,
      skillIds: [SKILL.id],
      mistakes: "mixed",
      dueOn: DUE,
    });
    expect(got).toMatchObject({
      value: {
        given: 3,
        got: { mistakes: ["c-leo", "c-amara"], [SKILL.id]: ["c-leo", "c-amara", "c-priya"] },
        left: [{ clerkId: "c-priya", why: "none" }],
      },
    });
    // sent again with one more skill, only the new one is given and the rest is told apart
    const again = await actionAssignMany({
      studentClerkIds: ["c-leo"],
      skillIds: [SKILL.id, OTHER.id],
      dueOn: DUE,
    });
    expect(again).toMatchObject({
      value: {
        given: 1,
        got: { [OTHER.id]: ["c-leo"] },
        left: [{ clerkId: "c-leo", why: "has", piece: SKILL.id }],
      },
    });
  });

  it("gives two different sets at once, and never the same one twice for a day", async () => {
    const one = { studentClerkId: "c-leo", ...work };
    await actionAssign({ ...one, mistakes: "mixed" });
    await actionAssign({ ...one, mistakes: SKILL.id });
    expect(await actionAssign({ ...one, mistakes: "mixed" })).toEqual({ ok: true, value: 0 });
    expect(homework()).toHaveLength(2);
  });

  it("saves nothing when the mistakes could not be counted, or the skill is unknown", async () => {
    m.fails = true;
    expect((await actionAssign({ studentClerkId: "c-leo", mistakes: "mixed", ...work })).ok).toBe(
      false
    );
    m.fails = false;
    expect((await actionAssign({ studentClerkId: "c-leo", mistakes: "nope", ...work })).ok).toBe(
      false
    );
    expect(homework()).toHaveLength(0);
  });
});

describe("how many each has", () => {
  it("is told for the tutor's own students and class only", async () => {
    vi.mocked(teachable).mockResolvedValueOnce(["c-leo"]);
    expect(await actionMistakeCounts({ clerkIds: ["c-leo", "c-amara"] })).toEqual({
      ok: true,
      value: { "c-leo": m.counts["c-leo"] },
    });
    const all = await actionMistakeCounts({ cohortId: COHORT });
    expect(all.ok && Object.keys(all.value)).toHaveLength(3);
    vi.mocked(leadsClass).mockResolvedValueOnce(false);
    expect((await actionMistakeCounts({ cohortId: COHORT })).ok).toBe(false);
    vi.mocked(tutorCaller).mockResolvedValueOnce(null);
    expect((await actionMistakeCounts({ clerkIds: ["c-leo"] })).ok).toBe(false);
  });

  it("says when it could not be read", async () => {
    m.fails = true;
    expect(await actionMistakeCounts({ clerkIds: ["c-leo"] })).toMatchObject({ ok: false });
  });
});
