// A practice in class: one at a time, ended at its own time, never for a class that is not the teacher's,
// and what a student is told of it.
import { beforeEach, expect, it, vi } from "vitest";

vi.mock("server-only", () => ({}));
vi.mock("next/cache", () => ({ revalidatePath: vi.fn() }));

type Row = Record<string, unknown>;
const tables: Record<string, Row[]> = {};
/** What the database says to an insert: another screen was first. */
let taken: (() => void) | null = null;
function query(table: string) {
  let test = (_r: Row) => true;
  let act = () => null as unknown;
  let write: Row | null = null;
  let made: Row | null = null;
  let refused: Error | null = null;
  const and = (f: (r: Row) => boolean) => {
    const was = test;
    test = (r) => was(r) && f(r);
    return q;
  };
  const rows = () => (tables[table] ?? []).filter(test);
  const answer = () => {
    act();
    if (write) for (const r of rows()) Object.assign(r, write);
    return { data: made ? [made] : rows(), error: refused as unknown };
  };
  const q: Record<string, unknown> = {
    select: () => q,
    order: () => q,
    limit: () => q,
    gte: (c: string, v: string) => and((r) => String(r[c]) >= v),
    range: () => q,
    eq: (c: string, v: unknown) => and((r) => r[c] === v),
    in: (c: string, vs: unknown[]) => and((r) => vs.includes(r[c])),
    is: (c: string, v: unknown) => and((r) => (r[c] ?? null) === v),
    not: (c: string, _op: string, v: unknown) => and((r) => (r[c] ?? null) !== v),
    update: (v: Row) => {
      write = v;
      return q;
    },
    insert: (v: Row) => {
      if (taken) {
        const other = taken;
        act = () => {
          other();
          throw Object.assign(new Error("duplicate"), { code: "23505" });
        };
      } else {
        const first = !tables[table]?.some((r) => r.id === NEW);
        const row: Row = {
          id: first ? NEW : crypto.randomUUID(),
          created_at: new Date().toISOString(),
          ...v,
        };
        if (tables[table]?.some((r) => r.id === row.id))
          refused = Object.assign(new Error("duplicate"), { code: "23505" });
        else {
          made = row;
          (tables[table] ??= []).push(made);
        }
      }
      return q;
    },
  };
  const one = async () => {
    try {
      const { data, error } = answer();
      return { data: data[0] ?? null, error };
    } catch (error) {
      return { data: null, error };
    }
  };
  q.single = one;
  q.maybeSingle = one;
  q.then = (ok: (v: unknown) => unknown) => Promise.resolve(answer()).then(ok);
  return q;
}
vi.mock("@/lib/school/db", () => ({ untypedAdmin: () => ({ from: query }) }));

const ctx = { readOnly: false, school: { id: "s1" }, viewer: { userId: "t1" } };
vi.mock("@/lib/school/access", () => ({
  VIEWING_AS: "Viewing as",
  requireSchoolContext: vi.fn(async () => ctx),
  classForMember: vi.fn(async (_c: unknown, id: string) =>
    id === CLASS ? { id, name: "Period 2" } : null
  ),
  closedClasses: async () => [],
}));
vi.mock("@/lib/assembler/bank", () => ({
  loadAdmittedByIds: async () => ({ items: [], snapshots: new Map() }),
}));
const questionsForClass = vi.fn(async () => ["q1", "q2"] as string[] | null);
vi.mock("@/lib/school/class-questions", () => ({ questionsForClass }));

const CLASS = "11111111-1111-4111-8111-111111111111";
const OTHER = "22222222-2222-4222-8222-222222222222";
const OPEN = "33333333-3333-4333-8333-333333333333";
const NEW = "44444444-4444-4444-8444-444444444444";
const { assignRest, startPractice, endPractice, practiceNow } = await import("./practice-actions");
const { livePracticeFor, pastPractices, placesIn, resultsOf } =
  await import("@/lib/school/practice");

const ago = (minutes: number) => new Date(Date.now() - minutes * 60_000).toISOString();
const practice = (minutesAgo: number, more: Row = {}): Row => ({
  id: OPEN,
  school_id: "s1",
  class_id: CLASS,
  kind: "skill_practice",
  target_id: "m-percentages",
  title: "Percentages",
  due_on: "2026-12-30",
  created_at: ago(minutesAgo),
  cancelled_at: null,
  student_user_ids: null,
  question_ids: ["q1", "q2"],
  practice_started_at: ago(minutesAgo),
  practice_minutes: 15,
  practice_ended_at: null,
  ...more,
});
const start = { classId: CLASS, skillId: "m-percentages", minutes: 15 as const };

beforeEach(() => {
  for (const k of Object.keys(tables)) delete tables[k];
  taken = null;
  ctx.readOnly = false;
  questionsForClass.mockClear();
});

it("starts one, with the questions its length holds", async () => {
  expect(await startPractice(start)).toMatchObject({
    ok: true,
    message: "Practice started.",
    id: NEW,
  });
  expect(questionsForClass).toHaveBeenCalledWith("skill_practice", "m-percentages", new Set(), 10);
  expect(tables.school_assignments[0]).toMatchObject({ class_id: CLASS, practice_minutes: 15 });
});

it("answers with the one already running, on this screen or another", async () => {
  tables.school_assignments = [practice(3)];
  expect(await startPractice(start)).toMatchObject({ ok: true, id: OPEN });
  expect(tables.school_assignments).toHaveLength(1);
  tables.school_assignments = [];
  taken = () => tables.school_assignments.push(practice(0));
  expect(await startPractice(start)).toMatchObject({ ok: true, id: OPEN });
});

it("closes one that ran out, at its own time, before the next", async () => {
  tables.school_assignments = [practice(40)];
  expect(await startPractice(start)).toMatchObject({ ok: true, id: NEW });
  const ended = Date.parse(tables.school_assignments[0].practice_ended_at as string);
  expect(Math.abs(ended - (Date.now() - 25 * 60_000))).toBeLessThan(5_000);
});

it("refuses another teacher's class, and an admin who is only looking", async () => {
  expect((await startPractice({ ...start, classId: OTHER })).ok).toBe(false);
  expect((await practiceNow({ classId: OTHER, practiceId: OPEN })).ok).toBe(false);
  tables.school_assignments = [practice(3)];
  ctx.readOnly = true;
  expect((await startPractice(start)).ok).toBe(false);
  expect((await endPractice({ classId: CLASS, practiceId: OPEN })).ok).toBe(false);
  expect(tables.school_assignments[0].practice_ended_at).toBeNull();
});

it("ends one now", async () => {
  tables.school_assignments = [practice(3)];
  expect((await endPractice({ classId: CLASS, practiceId: OPEN })).ok).toBe(true);
  const ended = Date.parse(tables.school_assignments[0].practice_ended_at as string);
  expect(Math.abs(ended - Date.now())).toBeLessThan(5_000);
});

const seated = (more: Row = {}) => [
  {
    id: "u1",
    clerk_id: "k1",
    school_seats: [
      { removed_at: null, class: { id: CLASS, name: "Period 2", archived_at: null }, ...more },
    ],
  },
];

it("tells a seated student of the practice while it runs, and whether they are done", async () => {
  tables.users = seated();
  tables.school_assignments = [practice(5)];
  const p = await livePracticeFor("k1");
  expect(p).toMatchObject({
    id: OPEN,
    className: "Period 2",
    skillId: "m-percentages",
    done: false,
  });
  expect(Math.abs(p!.left - 10 * 60_000)).toBeLessThan(5_000);
  tables.school_assignments = [practice(16)];
  expect(await livePracticeFor("k1")).toBeNull();
  tables.school_assignments = [practice(5, { practice_ended_at: ago(1) })];
  expect(await livePracticeFor("k1")).toBeNull();
});

it("tells nothing to a student who left the class", async () => {
  tables.users = seated({ removed_at: ago(60) });
  tables.school_assignments = [practice(5)];
  expect(await livePracticeFor("k1")).toBeNull();
});

it("sends a finished practice to those who did not finish it, once", async () => {
  const over = { practice_ended_at: ago(20) };
  tables.school_assignments = [practice(40, over)];
  tables.school_seats = ["a", "b"].map((k) => ({
    id: `seat-${k}`,
    class_id: CLASS,
    removed_at: null,
    student_user_id: `user-${k}`,
    student: { clerk_id: `clerk-${k}`, first_name: k, last_name: null },
  }));
  tables.quiz_runs = [
    {
      id: "r1",
      student_id: "clerk-a",
      kind: "practice-set",
      scope: `class:${OPEN}`,
      completed_at: ago(25),
    },
  ];
  const ask = { classId: CLASS, practiceId: OPEN };
  expect(await assignRest(ask)).toMatchObject({ ok: true });
  expect(tables.school_assignments[1]).toMatchObject({
    question_ids: ["q1", "q2"],
    student_user_ids: ["user-b"],
  });
  // homework, not a second practice
  expect(tables.school_assignments[1].practice_started_at).toBeUndefined();
  expect(await assignRest(ask)).toMatchObject({ ok: true });
  expect(tables.school_assignments).toHaveLength(2);
});

it("sends the rest once when it is pressed twice at the same moment, and again after it was taken off", async () => {
  tables.school_assignments = [practice(40, { practice_ended_at: ago(20) })];
  tables.school_seats = [
    {
      id: "seat-a",
      class_id: CLASS,
      removed_at: null,
      student_user_id: "user-a",
      student: { clerk_id: "clerk-a", first_name: "a", last_name: null },
    },
  ];
  const ask = { classId: CLASS, practiceId: OPEN };
  const both = await Promise.all([assignRest(ask), assignRest(ask)]);
  expect(both.map((r) => r.ok)).toEqual([true, true]);
  expect(tables.school_assignments).toHaveLength(2);
  // taken off is marked, not deleted: the next press brings the same homework back
  tables.school_assignments[1].cancelled_at = ago(1);
  tables.school_assignments[1].due_on = "2026-01-01";
  expect((await assignRest(ask)).ok).toBe(true);
  expect(tables.school_assignments).toHaveLength(2);
  expect(tables.school_assignments[1].cancelled_at).toBeNull();
  expect(tables.school_assignments[1].due_on).not.toBe("2026-01-01");
});

const seat = (k: string, more: Row = {}): Row => ({
  id: `seat-${k}`,
  class_id: CLASS,
  joined_at: ago(900),
  removed_at: null,
  student_user_id: `user-${k}`,
  student: { clerk_id: `clerk-${k}`, first_name: k, last_name: null },
  ...more,
});
const ranIt = (k: string, completed_at: string | null): Row => ({
  id: `run-${k}`,
  student_id: `clerk-${k}`,
  kind: "practice-set",
  scope: `class:${OPEN}`,
  completed_at,
});

it("counts the class as it sat when it ended, in the list and on its own page", async () => {
  const p = practice(60, { practice_ended_at: ago(50) });
  tables.school_assignments = [p];
  tables.school_seats = [
    seat("a"),
    // finished it, and left since: the results still hold them
    seat("b", { removed_at: ago(20) }),
    // had left before it, and came after it: never in it
    seat("c", { removed_at: ago(200) }),
    seat("d", { joined_at: ago(10) }),
    seat("e"),
    // moved away and back: one student
    seat("f", { removed_at: ago(30) }),
    seat("f2", { joined_at: ago(25), student: seat("f").student }),
  ];
  tables.quiz_runs = [ranIt("a", null), ranIt("b", ago(52)), ranIt("f", ago(51))];
  tables.quiz_run_responses = [
    { run_id: "run-b", question_id: "q1", student_answer: "A", is_correct: true },
  ];
  const row = p as never;
  const places = await placesIn(row);
  expect(places.map((x) => [x.name, x.at, x.here])).toEqual([
    ["a", "going", true],
    ["b", "done", false],
    ["e", "waiting", true],
    ["f", "done", true],
  ]);
  const [past] = await pastPractices([CLASS]);
  expect([past.done, past.of]).toEqual([places.filter((x) => x.at === "done").length, 4]);
  const { students } = await resultsOf(row);
  expect(students.find((x) => x.clerkId === "clerk-b")).toMatchObject({ right: 1, asked: 1 });
  // the rest goes to those who are still here
  await assignRest({ classId: CLASS, practiceId: OPEN });
  expect(tables.school_assignments[1].student_user_ids).toEqual(["user-a", "user-e"]);
});

it("offers no rest when those who did not finish have all left", async () => {
  tables.school_assignments = [practice(60, { practice_ended_at: ago(50) })];
  tables.school_seats = [seat("a", { removed_at: ago(20) })];
  expect(await assignRest({ classId: CLASS, practiceId: OPEN })).toMatchObject({
    ok: false,
    message: "Those who did not finish it have left the class.",
  });
});

it("shows only who sits in the class while it runs", async () => {
  tables.school_seats = [seat("a"), seat("b", { removed_at: ago(1) })];
  tables.quiz_runs = [ranIt("b", null)];
  const places = await placesIn(practice(5) as never);
  expect(places.map((x) => x.name)).toEqual(["a"]);
});

it("calls nobody still finishing once their last answer is in, or its moment is over", async () => {
  tables.school_seats = [seat("a"), seat("b"), seat("c")];
  tables.quiz_runs = [ranIt("a", null), ranIt("b", null)];
  tables.quiz_run_responses = [
    { run_id: "run-a", answered_at: ago(1) },
    { run_id: "run-b", answered_at: ago(4) },
  ];
  const finishing = async (ended: number) =>
    (await placesIn(practice(10, { practice_ended_at: ago(ended) }) as never))
      .filter((x) => x.finishing)
      .map((x) => x.name);
  expect(await finishing(1.5)).toEqual(["b"]);
  expect(await finishing(2.1)).toEqual([]);
});

it("does not send the rest of one still going, or of a class that is not theirs", async () => {
  tables.school_assignments = [practice(3)];
  expect((await assignRest({ classId: CLASS, practiceId: OPEN })).ok).toBe(false);
  expect((await assignRest({ classId: OTHER, practiceId: OPEN })).ok).toBe(false);
  expect(tables.school_assignments).toHaveLength(1);
});

it("waits for a student on their last question before it sends the rest", async () => {
  const seat = { id: "seat-a", class_id: CLASS, removed_at: null, student_user_id: "user-a" };
  tables.school_seats = [
    { ...seat, student: { clerk_id: "clerk-a", first_name: "a", last_name: null } },
  ];
  tables.quiz_runs = [
    {
      id: "r1",
      student_id: "clerk-a",
      kind: "practice-set",
      scope: `class:${OPEN}`,
      completed_at: null,
    },
  ];
  const ask = { classId: CLASS, practiceId: OPEN };
  tables.school_assignments = [practice(10, { practice_ended_at: ago(1) })];
  expect((await assignRest(ask)).ok).toBe(false);
  tables.school_assignments = [practice(10, { practice_ended_at: ago(3) })];
  expect((await assignRest(ask)).ok).toBe(true);
  expect(tables.school_assignments).toHaveLength(2);
});

it("lists past practices that somebody took part in, and none when they can't be read", async () => {
  tables.school_assignments = [practice(60, { practice_ended_at: ago(50) })];
  expect(await pastPractices([CLASS])).toEqual([]);
  tables.school_seats = [seat("a"), seat("b")];
  tables.quiz_runs = [
    {
      id: "r1",
      student_id: "clerk-a",
      kind: "practice-set",
      scope: `class:${OPEN}`,
      completed_at: ago(52),
    },
  ];
  expect(await pastPractices([CLASS])).toMatchObject([{ row: { id: OPEN }, done: 1, of: 2 }]);
  const said = vi.spyOn(console, "error").mockImplementation(() => {});
  Object.defineProperty(tables, "quiz_runs", {
    configurable: true,
    get: () => {
      throw new Error("no connection");
    },
  });
  expect(await pastPractices([CLASS])).toEqual([]);
  expect(said).toHaveBeenCalled();
  said.mockRestore();
});
