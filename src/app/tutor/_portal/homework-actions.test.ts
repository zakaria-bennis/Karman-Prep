// Assign all: each student is given what was chosen for them, once, however often and from however many tabs it is
// pressed. Whoever has homework, is paused or refunded, or has left the list is not touched, and one that fails
// leaves the others theirs. Run against an in-memory database, so the rows written are the rows checked.
import { beforeEach, describe, expect, it, vi } from "vitest";
import { memorySupabase } from "@/test/memory-supabase";

type Row = Record<string, unknown>;
vi.mock("server-only", () => ({}));
const tables = vi.hoisted(() => ({
  current: {} as Record<string, Row[]>,
  refuse: null as string | null,
}));
vi.mock("@/lib/supabase/server", () => ({
  createAdminClient: () => {
    const { client } = memorySupabase(tables.current);
    return {
      from: (table: string) => {
        const chain = (client as { from: (t: string) => Record<string, unknown> }).from(table);
        const insert = chain.insert as (rows: Row[]) => unknown;
        chain.insert = (rows: Row[]) =>
          table === "tutor_homework" && rows.some((r) => r.student_user_id === tables.refuse)
            ? Promise.resolve({ error: { code: "XX000", message: "down" } })
            : insert.call(chain, rows);
        return chain;
      },
    };
  },
}));
vi.mock("@/lib/tutor-portal/access", () => ({
  tutorWriter: vi.fn(),
  assignable: vi.fn(async (_: unknown, ids: string[]) => ids.filter((id) => id !== "c-gone")),
  teachable: vi.fn(async (_: unknown, ids: string[]) => ids),
}));
vi.mock("@/lib/tutor-portal/findings-server", () => ({ loadFindings: vi.fn() }));

import { assignable, tutorWriter } from "@/lib/tutor-portal/access";
import { loadFindings } from "@/lib/tutor-portal/findings-server";
import { loadOffers } from "@/lib/tutor-portal/homework-offers";
import { actionGiveOffers } from "./homework-actions";

const tutor = {
  clerkId: "t",
  userId: "u-t",
  role: "tutor",
  kind: "staff",
  zone: "America/Chicago",
};
const inDays = (n: number) => new Date(Date.now() + n * 86_400_000).toISOString().slice(0, 10);
const [A, B] = ["rw-main-idea", "m-percentages"];
const offer = (clerkId: string) => ({
  clerkId,
  sets: [
    { skillId: A, dueOn: inDays(2) },
    { skillId: B, dueOn: inDays(4) },
  ],
});
const press = (...who: string[]) => actionGiveOffers({ offers: who.map(offer) });
const of = (id: string) => tables.current.tutor_homework.filter((h) => h.student_user_id === id);
const had = (id: string, over: Row = {}): Row => ({
  id: `h-${id}`,
  student_user_id: `u-${id}`,
  assigned_by_user_id: "u-other",
  kind: "skill_practice",
  target_id: A,
  due_on: inDays(3),
  status: "assigned",
  created_at: new Date(Date.now() - 86_400_000).toISOString(),
  ...over,
});

beforeEach(() => {
  vi.clearAllMocks();
  vi.mocked(tutorWriter).mockResolvedValue(tutor as never);
  tables.refuse = null;
  tables.current = {
    users: ["ada", "ben", "cole"].map((n) => ({ id: `u-${n}`, clerk_id: `c-${n}` })),
    tutor_homework: [],
    quiz_runs: [],
    cohort_members: [],
    cohorts: [],
    plan_grants: [],
  };
});

describe("Assign all", () => {
  it("gives each student each piece with its own day", async () => {
    const r = await press("c-ada", "c-ben");
    expect(r).toEqual({ ok: true, value: { given: ["c-ada", "c-ben"], left: [] } });
    expect(of("u-ada").map((h) => [h.target_id, h.due_on, h.assigned_by_user_id])).toEqual([
      [A, inDays(2), "u-t"],
      [B, inDays(4), "u-t"],
    ]);
  });

  it("gives it once, pressed twice in a row or from two tabs at once", async () => {
    await Promise.all([press("c-ada", "c-ben"), press("c-ada", "c-ben")]);
    const again = await press("c-ada", "c-ben");
    expect(tables.current.tutor_homework).toHaveLength(4);
    expect(again).toMatchObject({ value: { given: [], left: [{ why: "has" }, { why: "has" }] } });
  });

  it("gives it again once it was taken back or its day has passed", async () => {
    await press("c-ada");
    for (const h of of("u-ada")) h.status = "cancelled";
    expect(await press("c-ada")).toMatchObject({ value: { given: ["c-ada"] } });
    for (const h of of("u-ada"))
      if (h.status === "assigned") Object.assign(h, { status: "completed", due_on: inDays(-2) });
    expect(await press("c-ada")).toMatchObject({ value: { given: ["c-ada"] } });
    expect(of("u-ada")).toHaveLength(6);
  });

  it("never touches a student who has homework, whoever set it, late included", async () => {
    tables.current.tutor_homework = [had("ada"), had("ben", { due_on: inDays(-9) })];
    const r = await press("c-ada", "c-ben", "c-cole");
    expect(r).toMatchObject({ value: { given: ["c-cole"] } });
    expect([of("u-ada").length, of("u-ben").length]).toEqual([1, 1]);
  });

  it("gives the others theirs when one fails, and names it", async () => {
    tables.refuse = "u-ben";
    expect(await press("c-ada", "c-ben", "c-cole")).toEqual({
      ok: true,
      value: { given: ["c-ada", "c-cole"], left: [{ clerkId: "c-ben", why: "failed" }] },
    });
    tables.refuse = null;
    expect(await press("c-ben")).toMatchObject({ value: { given: ["c-ben"] } });
  });

  it("gives nothing to one whose hours were refunded, whose class is over, or who left the list", async () => {
    const paid = { plan_id: "private-10", source: "purchase", expires_at: null };
    tables.current.plan_grants = [
      { ...paid, user_id: "c-ada", revoked_at: "2026-12-01T00:00:00Z" },
      { ...paid, user_id: "c-cole", revoked_at: null },
    ];
    tables.current.cohorts = [{ id: "k", status: "completed" }];
    tables.current.cohort_members = [{ user_id: "u-ben", cohort_id: "k", left_at: null }];
    const r = await press("c-ada", "c-ben", "c-cole", "c-gone");
    expect(r).toMatchObject({ value: { given: ["c-cole"] } });
    expect(tables.current.tutor_homework).toHaveLength(2);
  });

  it("refuses what is no skill, too many, twice the same, and an admin only looking", async () => {
    const bad = (sets: { skillId: string; dueOn: string }[]) =>
      actionGiveOffers({ offers: [{ clerkId: "c-ada", sets }] });
    const one = offer("c-ada").sets[0];
    expect((await bad([{ ...one, skillId: "nope" }])).ok).toBe(false);
    expect((await bad([one, one])).ok).toBe(false);
    expect((await bad([])).ok).toBe(false);
    expect((await bad([{ ...one, dueOn: inDays(500) }])).ok).toBe(false);
    vi.mocked(tutorWriter).mockResolvedValue("You're viewing as this tutor." as never);
    expect((await press("c-ada")).ok).toBe(false);
    expect(tables.current.tutor_homework).toHaveLength(0);
  });

  it("says it is the plan when an outside tutor's has ended", async () => {
    vi.mocked(tutorWriter).mockResolvedValue({ ...tutor, kind: "affiliate" } as never);
    vi.mocked(assignable).mockResolvedValueOnce([]);
    expect(await press("c-ada")).toEqual({
      ok: false,
      error: "Your Tutor affiliate plan isn't active, so homework can't be set.",
    });
  });
});

describe("what is chosen for a student", () => {
  const teach = (...ids: string[]) =>
    ({ teach: ids.map((id) => ({ id, reading: "gap" })), habit: null, answers: 50 }) as never;
  const session = (student: string, transcript: string | null, days = 1) => ({
    tutor_user_id: "u-t",
    student_user_id: student,
    starts_at: new Date(Date.now() - days * 86_400_000).toISOString(),
    canceled_at: null,
    no_show_at: null,
    transcript,
  });
  const outside = { userId: "u-t", kind: "affiliate" as const };

  it("is from the last session and the study plan, either alone, and nothing from neither", async () => {
    vi.mocked(loadFindings).mockImplementation(async (id) =>
      id === "c-cole" ? teach() : id === "c-ben" ? teach() : teach(B)
    );
    tables.current.study_plans = [];
    tables.current.tutor_own_sessions = [
      session("u-ada", "Walter: Verb tense today", 2),
      session("u-ada", "Walter: Scatterplots", 9),
      session("u-ben", "Walter: Verb tense today"),
      session("u-cole", "Walter: hello"),
    ];
    const got = await loadOffers(outside, ["c-ada", "c-ben", "c-cole"]);
    const names = Object.entries(got).map(([id, x]) => [id, x?.map((s) => s.name)]);
    expect(names).toEqual([
      ["c-ada", ["Verb tense", "Percentages"]],
      ["c-ben", ["Verb tense"]],
      ["c-cole", []],
    ]);
  });

  it("is not known, rather than none, when their work could not be read", async () => {
    vi.mocked(loadFindings).mockResolvedValue(null);
    tables.current.study_plans = [];
    tables.current.tutor_own_sessions = [];
    expect(await loadOffers(outside, ["c-ada"])).toEqual({ "c-ada": null });
  });

  it("a Karman tutor's class: whoever missed it was not taught in it", async () => {
    vi.mocked(loadFindings).mockResolvedValue(teach());
    Object.assign(tables.current, {
      study_plans: [],
      student_notes: [],
      cohort_members: ["ada", "ben"].map((n) => ({
        user_id: `u-${n}`,
        cohort_id: "k",
        left_at: null,
      })),
      session_transcripts: [
        {
          id: "x",
          tutor_user_id: "u-t",
          student_user_id: null,
          cohort_id: "k",
          session_id: "s",
          body: "Verb tense",
          created_at: new Date(Date.now() - 3_600_000).toISOString(),
        },
      ],
      class_attendance: [{ session_id: "s", student_user_id: "u-ben", present: false }],
    });
    const got = await loadOffers({ userId: "u-t", kind: "staff" }, ["c-ada", "c-ben"]);
    expect(got["c-ada"]?.map((s) => s.name)).toEqual(["Verb tense"]);
    expect(got["c-ben"]).toEqual([]);
  });
});
