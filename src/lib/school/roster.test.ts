// The school's numbers read every row, past Supabase's 1,000-row stop: the seat count sent to Stripe,
// the seats per class and the finished homework. A failed seat read throws, never counts as 0.
import { beforeEach, describe, expect, it, vi } from "vitest";

vi.mock("server-only", () => ({}));

type Row = Record<string, unknown>;
const tables: Record<string, Row[]> = {};
const failing = new Set<string>();
/** The most ids one read asked for. */
let longest = 0;
/** The columns each table was ordered by. */
const orders: Record<string, Set<string>> = {};
/** Like Supabase: a read without a range stops at 1,000 rows, with no error. */
function query(table: string) {
  let rows = [...(tables[table] ?? [])];
  let range: [number, number] | null = null;
  const q: Record<string, unknown> = {};
  q.select = () => q;
  q.eq = (c: string, v: unknown) => {
    rows = rows.filter((r) => r[c] === v);
    return q;
  };
  q.in = (c: string, vs: unknown[]) => {
    longest = Math.max(longest, vs.length);
    rows = rows.filter((r) => vs.includes(r[c]));
    return q;
  };
  q.is = (c: string, v: unknown) => {
    rows = rows.filter((r) => (r[c] ?? null) === v);
    return q;
  };
  q.not = (c: string, _op: string, v: unknown) => {
    rows = rows.filter((r) => (r[c] ?? null) !== v);
    return q;
  };
  for (const m of ["gte", "limit"]) q[m] = () => q;
  q.order = (c: string) => {
    (orders[table] ??= new Set()).add(c);
    return q;
  };
  q.range = (from: number, to: number) => {
    range = [from, to];
    return q;
  };
  q.then = (ok: (v: unknown) => unknown) =>
    Promise.resolve(
      failing.has(table)
        ? { data: null, error: new Error(`${table} down`) }
        : {
            data: range ? rows.slice(range[0], range[1] + 1) : rows.slice(0, 1000),
            error: null,
            count: rows.length,
          }
    ).then(ok);
  return q;
}
vi.mock("@/lib/school/db", () => ({ untypedAdmin: () => ({ from: query }) }));
vi.mock("@/lib/progress-glance/server", async (actual) => ({
  ...(await actual<typeof import("@/lib/progress-glance/server")>()),
  loadPracticeActivity: vi.fn(async () => new Map()),
}));
// how many finished pieces reached the homework check, by assignment
vi.mock("./homework", async (actual) => ({
  ...(await actual<typeof import("./homework")>()),
  completionFor: vi.fn((_a: unknown, finished: unknown[]) => String(finished.length)),
}));

const { loadClasses, schoolStudentCount, seatCounts } = await import("./roster");
const glance = await import("@/lib/progress-glance/server");

const seat = (i: number, student: string, cls = "c1") => ({
  id: `seat-${i}`,
  school_id: "s1",
  class_id: cls,
  student_user_id: student,
  removed_at: null,
});

beforeEach(() => {
  for (const k of Object.keys(tables)) delete tables[k];
  failing.clear();
});

describe("the seat count sent to Stripe", () => {
  it("counts every distinct seated student past 1,000 seats", async () => {
    // 1,500 seats: 1,200 students, 300 of them in a second class too
    tables.school_seats = [
      ...Array.from({ length: 1200 }, (_, i) => seat(i, `u${i}`)),
      ...Array.from({ length: 300 }, (_, i) => seat(1200 + i, `u${i}`, "c2")),
    ];
    expect(await schoolStudentCount("s1")).toBe(1200);
    const perClass = await seatCounts("s1");
    expect(perClass.get("c1")).toBe(1200);
    expect(perClass.get("c2")).toBe(300);
  });

  it("throws when the seats cannot be read, so the sync is skipped", async () => {
    failing.add("school_seats");
    await expect(schoolStudentCount("s1")).rejects.toThrow("school_seats down");
  });
});

describe("a school with 230 classes", () => {
  it("is read whole, some of its classes at a time", async () => {
    const classes = Array.from({ length: 230 }, (_, i) => ({
      id: `c${i}`,
      name: `Period ${i}`,
      joinCode: "X",
      meeting: null,
      teacherUserId: null,
      teacherName: null,
      createdAt: "2026-09-01T00:00:00Z",
    }));
    tables.school_seats = classes.map((c, i) => ({
      ...seat(i, `s${i}`, c.id),
      joined_at: "2026-09-01T00:00:00Z",
      student: { id: `u${i}`, clerk_id: `k${i}`, first_name: "A", last_name: "B" },
    }));
    longest = 0;
    const read = await loadClasses("s1", classes, new Date("2026-11-20T00:00:00Z"));
    expect(read.classes).toHaveLength(230);
    expect(read.classes.every((c) => c.students.length === 1)).toBe(true);
    expect(longest).toBeLessThanOrEqual(100);
  });
});

it("an answer given this week is practice, though its set was never finished", async () => {
  const at = "2026-11-19T10:00:00Z";
  const cls = { id: "c1", name: "P", joinCode: "X", meeting: null, teacherUserId: null };
  tables.school_seats = [
    {
      ...seat(1, "u1"),
      joined_at: "2026-09-01T00:00:00Z",
      student: { id: "u1", clerk_id: "k1", first_name: "A", last_name: "B" },
    },
  ];
  const last = async (finished: string | null) => {
    const act = {
      answers: [{ at, correct: true, skillId: "x", subSkillId: null }],
      lastPracticedAt: finished,
      secondsSince: 0,
      stored: new Map(),
    };
    vi.mocked(glance.loadPracticeActivity).mockResolvedValueOnce(new Map([["k1", act]]) as never);
    const now = new Date("2026-11-20T00:00:00Z");
    const read = await loadClasses("s1", [{ ...cls, teacherName: null, createdAt: "" }], now);
    return read.classes[0].students[0].lastPracticedAt;
  };
  expect(await last(null)).toBe(at);
  expect(await last("2026-11-01T00:00:00Z")).toBe(at);
  expect(await last("2026-11-19T12:00:00Z")).toBe("2026-11-19T12:00:00Z");
});

describe("finished homework", () => {
  it("leaves out a student moved here after it was due, who did the same for their last class", async () => {
    const at = (i: number, joined_at: string) => ({
      ...seat(i, `u${i}`),
      joined_at,
      student: { id: `u${i}`, clerk_id: `k${i}`, first_name: "A", last_name: `${i}`, email: null },
    });
    tables.school_seats = [at(1, "2026-11-01T00:00:00Z"), at(2, "2026-12-15T15:00:00Z")];
    tables.school_assignments = [
      {
        id: "a1",
        class_id: "c1",
        kind: "skill_practice",
        target_id: "m-linear-functions",
        title: "Linear functions",
        due_on: "2026-12-10",
        created_at: "2026-11-01T00:00:00Z",
        cancelled_at: null,
      },
    ];
    const cls = {
      id: "c1",
      name: "Period 3",
      joinCode: "X",
      meeting: null,
      teacherUserId: null,
      teacherName: null,
      createdAt: "",
    };
    // completionFor is told here: everyone did it
    const [view] = (await loadClasses("s1", [cls], new Date("2026-12-18T00:00:00Z"))).classes;
    expect(view.students).toHaveLength(2);
    expect(view.assignments[0]).toMatchObject({ done: 1, of: 1 });
  });
  it("keeps the past homework of a student who was moved away and came back", async () => {
    const at = (i: number, joined_at: string, removed_at: string | null = null, cls = "c1") => ({
      ...seat(i, "u1", cls),
      joined_at,
      removed_at,
      student: { id: "u1", clerk_id: "k1", first_name: "Xavier", last_name: "Reed" },
    });
    const work = (id: string, due_on: string, created_at: string) => ({
      id,
      class_id: "c1",
      kind: "skill_practice",
      target_id: "m-linear-functions",
      title: id,
      due_on,
      created_at,
      cancelled_at: null,
    });
    tables.school_seats = [
      at(1, "2026-10-01T15:00:00Z", "2026-11-10T15:00:00Z"),
      at(2, "2026-11-10T15:00:00Z", "2026-11-20T15:00:00Z", "c2"),
      at(3, "2026-11-20T15:00:00Z"),
    ];
    tables.school_assignments = [
      work("before they ever came", "2026-09-20", "2026-09-10T00:00:00Z"),
      work("while they sat here", "2026-10-20", "2026-10-10T00:00:00Z"),
      work("set and due while they were away", "2026-11-18", "2026-11-12T00:00:00Z"),
      work("out as they came back", "2026-11-25", "2026-11-12T00:00:00Z"),
    ];
    const cls = { id: "c1", name: "P", joinCode: "X", meeting: null, teacherUserId: null };
    // long after: the seat they came back to is not a new one
    const [view] = (
      await loadClasses(
        "s1",
        [{ ...cls, teacherName: null, createdAt: "" }],
        new Date("2027-03-01T00:00:00Z")
      )
    ).classes;
    // completionFor is told here: everyone did it
    expect(view.assignments.map((a) => [a.title, a.done, a.of])).toEqual([
      ["before they ever came", 0, 0],
      ["while they sat here", 1, 1],
      ["set and due while they were away", 0, 0],
      ["out as they came back", 1, 1],
    ]);
    // what the report's "Homework finished" counts
    expect(Object.keys(view.students[0].done)).toHaveLength(2);
    // and their own list has the same two
    tables.school_seats = tables.school_seats.map((x) => ({
      ...x,
      class: { id: x.class_id, name: "P", archived_at: null },
      school: { id: "s1", name: "S", status: "active", subscription_status: "active" },
    }));
    const { listSchoolHomeworkForStudent } = await import("./homework");
    const live = tables.school_seats.filter((x) => !x.removed_at) as never;
    const own = await listSchoolHomeworkForStudent(
      { userId: "u1", clerkId: "k1" },
      undefined,
      live
    );
    expect(own.map((x) => x.title)).toEqual(["while they sat here", "out as they came back"]);
  });
  it("lists the class in name order, whoever joined first", async () => {
    const at = (i: number, first_name: string) => ({
      ...seat(i, `u${i}`),
      joined_at: `2026-10-0${i}T15:00:00Z`,
      student: { id: `u${i}`, clerk_id: `k${i}`, first_name, last_name: "Lee" },
    });
    tables.school_seats = [at(1, "Zoe"), at(2, "Ana"), at(3, "Ana")];
    const cls = { id: "c1", name: "P", joinCode: "X", meeting: null, teacherUserId: null };
    const read = await loadClasses(
      "s1",
      [{ ...cls, teacherName: null, createdAt: "" }],
      new Date()
    );
    expect(read.classes[0].students.map((x) => x.name)).toEqual([
      "Ana Lee 1",
      "Ana Lee 2",
      "Zoe Lee",
    ]);
  });
  it("sees every finished practice of the class, past 1,000", async () => {
    tables.school_seats = [
      {
        ...seat(1, "u1"),
        joined_at: "2026-11-01T00:00:00Z",
        student: { id: "u1", clerk_id: "k1", first_name: "A", last_name: "B", email: null },
      },
    ];
    tables.school_assignments = [
      {
        id: "a1",
        class_id: "c1",
        kind: "skill_practice",
        target_id: "m-linear-functions",
        title: "Linear functions",
        due_on: "2026-12-10",
        created_at: "2026-11-01T00:00:00Z",
        cancelled_at: null,
      },
    ];
    tables.catalog_practice_sessions = Array.from({ length: 1500 }, (_, i) => ({
      id: `p${i}`,
      student_id: "k1",
      skill_id: "m-linear-functions",
      completed_at: "2026-11-05T00:00:00Z",
    }));
    failing.add("school_nudges"); // the nudges table may not be installed yet
    const cls = {
      id: "c1",
      name: "Period 3",
      joinCode: "X",
      meeting: null,
      teacherUserId: null,
      teacherName: null,
      createdAt: "",
    };
    const read = await loadClasses("s1", [cls], new Date("2026-11-20T00:00:00Z"));
    expect(read.classes[0].students[0].done.a1).toBe("1500");
  });

  it("asks only the students it was sent to, and counts the rest out", async () => {
    const student = (n: number) => ({
      ...seat(n, `u${n}`),
      joined_at: "2026-11-01T00:00:00Z",
      student: { id: `u${n}`, clerk_id: `k${n}`, first_name: `S${n}`, last_name: "", email: null },
    });
    tables.school_seats = [student(1), student(2), student(3)];
    const work = (id: string, only: string[] | null) => ({
      id,
      class_id: "c1",
      kind: "skill_practice",
      target_id: "m-linear-functions",
      title: "Linear functions",
      due_on: "2026-12-10",
      created_at: "2026-11-01T00:00:00Z",
      cancelled_at: null,
      student_user_ids: only,
    });
    // the third went to a student who has since left the class
    tables.school_assignments = [
      work("all", null),
      work("two", ["u1", "u2"]),
      work("gone", ["u9"]),
    ];
    failing.add("school_nudges");
    const cls = {
      id: "c1",
      name: "Period 3",
      joinCode: "X",
      meeting: null,
      teacherUserId: null,
      teacherName: null,
      createdAt: "",
    };
    const view = (await loadClasses("s1", [cls], new Date("2026-11-20T00:00:00Z"))).classes[0];
    expect(view.assignments.map((a) => [a.id, a.of])).toEqual([
      ["all", 3],
      ["two", 2],
    ]);
    const third = view.students.find((s) => s.userId === "u3")!;
    expect(Object.keys(third.done)).toEqual(["all"]);
  });

  it("reads every piece of homework past 1,000, in an order that never changes between pages", async () => {
    tables.school_assignments = Array.from({ length: 1500 }, (_, i) => ({
      id: `a${i}`,
      class_id: "c1",
      kind: "skill_practice",
      target_id: "m-linear-functions",
      title: "Linear functions",
      due_on: "2026-12-10",
      created_at: "2026-11-01T00:00:00Z",
      cancelled_at: null,
      student_user_ids: null,
    }));
    const cls = {
      id: "c1",
      name: "Period 3",
      joinCode: "X",
      meeting: null,
      teacherUserId: null,
      teacherName: null,
      createdAt: "",
    };
    const { classes } = await loadClasses("s1", [cls], new Date("2026-11-20T00:00:00Z"));
    expect(classes[0].assignments).toHaveLength(1500);
    expect([...orders.school_assignments]).toEqual(["due_on", "id"]);
    failing.add("school_assignments");
    await expect(loadClasses("s1", [cls])).rejects.toThrow("school_assignments down");
  });

  it("opens for a school of 400 students, asking for some of them at a time", async () => {
    tables.school_seats = Array.from({ length: 400 }, (_, i) => ({
      ...seat(i, `u${i}`),
      joined_at: "2026-11-01T00:00:00Z",
      student: { id: `u${i}`, clerk_id: `k${i}`, first_name: `S${i}`, last_name: "", email: null },
    }));
    tables.school_nudges = [
      { school_id: "s1", student_user_id: "u399", created_at: "2026-11-19T00:00:00Z" },
    ];
    longest = 0;
    const cls = {
      id: "c1",
      name: "Period 3",
      joinCode: "X",
      meeting: null,
      teacherUserId: null,
      teacherName: null,
      createdAt: "",
    };
    const { classes } = await loadClasses("s1", [cls], new Date("2026-11-20T00:00:00Z"));
    expect(classes[0].students).toHaveLength(400);
    expect(classes[0].students.at(-1)!.nudgedAt).toBe("2026-11-19T00:00:00Z");
    expect(longest).toBeLessThanOrEqual(100);
  });

  it("gives a student every exam their score is made from, and the day they first came", async () => {
    const mine = (id: string, joined_at: string, removed_at: string | null) => ({
      ...seat(1, "u1"),
      id,
      joined_at,
      removed_at,
      student: { id: "u1", clerk_id: "k1", first_name: "A", last_name: "B" },
    });
    tables.school_seats = [
      mine("old", "2026-10-01T00:00:00Z", "2026-11-18T00:00:00Z"),
      mine("new", "2026-11-19T00:00:00Z", null),
    ];
    const test = (id: string, completed_at: string, total: number) => ({
      id,
      student_id: "k1",
      kind: "full-test",
      completed_at,
      predicted: { total, reading: total / 2, math: total / 2 },
    });
    tables.quiz_runs = [
      test("b", "2026-11-10T00:00:00Z", 1260),
      test("a", "2026-10-10T00:00:00Z", 1100),
    ];
    const cls = {
      id: "c1",
      name: "Period 3",
      joinCode: "X",
      meeting: null,
      teacherUserId: null,
      teacherName: null,
      createdAt: "",
    };
    const read = await loadClasses("s1", [cls], new Date("2026-11-20T00:00:00Z"));
    const [one] = read.classes[0].students;
    expect(one.score.now).toBe(1260);
    expect(one.scored.map((x) => x.total)).toEqual([1100, 1260]);
    expect(one.joinedAt).toBe("2026-11-19T00:00:00Z");
    expect(one.sinceAt).toBe("2026-10-01T00:00:00Z");
  });

  it("a failed practice read fails the page, never files the class as idle", async () => {
    tables.school_seats = [
      {
        ...seat(1, "u1"),
        joined_at: "2026-11-01T00:00:00Z",
        student: { id: "u1", clerk_id: "k1", first_name: "A", last_name: "B", email: null },
      },
    ];
    tables.school_assignments = [];
    vi.mocked(glance.loadPracticeActivity).mockRejectedValueOnce(new Error("a page failed"));
    const cls = {
      id: "c1",
      name: "Period 3",
      joinCode: "X",
      meeting: null,
      teacherUserId: null,
      teacherName: null,
      createdAt: "",
    };
    await expect(loadClasses("s1", [cls], new Date("2026-11-20T00:00:00Z"))).rejects.toThrow(
      "a page failed"
    );
  });
});

describe("a big school", () => {
  it("never names more students in one read than the database takes", async () => {
    // 600 students in one read made an address it refuses (414), and the school's pages did not open
    tables.school_seats = Array.from({ length: 600 }, (_, i) => ({
      ...seat(i, `u${i}`),
      joined_at: "2026-11-01T00:00:00Z",
      student: { id: `u${i}`, clerk_id: `clerk-${i}`, first_name: "Kai", last_name: null },
    }));
    tables.school_assignments = [];
    longest = 0;
    const cls = { id: "c1", name: "Class" } as Parameters<typeof loadClasses>[1][number];
    const { classes } = await loadClasses("s1", [cls], new Date("2026-12-01T00:00:00Z"));
    expect(classes[0].students).toHaveLength(600);
    expect(longest).toBeGreaterThan(0);
    expect(longest).toBeLessThanOrEqual(100);
  });
});
