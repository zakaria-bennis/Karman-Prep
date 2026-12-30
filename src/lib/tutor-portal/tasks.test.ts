import { appleHealth } from "@/lib/tutor-connections/health";
import { describe, expect, it } from "vitest";
import type { SkillFinding } from "./findings";
import { dueFor, offersFor, tasksOf } from "./tasks";
import type { RosterStudent, TutorSession } from "./types";

const NOW = new Date(2026, 11, 14, 12).getTime();
const at = (hours: number) => new Date(NOW + hours * 3_600_000).toISOString();

const student = (id: string, over: Partial<RosterStudent> = {}): RosterStudent => ({
  id,
  clerkId: `c-${id}`,
  name: id,
  first: id,
  track: "private",
  cohortId: null,
  predicted: null,
  week: 0,
  lastActive: null,
  flags: 0,
  homeworkOpen: 0,
  homeworkLate: 0,
  slip: null,
  slipFrom: null,
  away: null,
  nextAt: null,
  testDate: null,
  ...over,
});
const session = (id: string, from: number, over: Partial<TutorSession> = {}): TutorSession => ({
  id,
  kind: "private",
  start: at(from),
  end: at(from + 1),
  minutes: 60,
  who: id,
  studentId: "theo",
  cohortId: null,
  joinUrl: null,
  status: "completed",
  noteSent: false,
  marked: false,
  ...over,
});
const gap: SkillFinding = {
  id: "verb-forms",
  name: "Verb forms",
  section: "Reading and Writing",
  level: 1,
  reading: "gap",
  says: "Doesn't know it yet",
  todo: "Teach it from the start",
  missed: 4,
  of: 6,
};
const empty = {
  students: [] as RosterStudent[],
  classes: [],
  sessions: [] as TutorSession[],
  flags: [],
  unread: [],
  setup: { calendar: true, payouts: true },
  readOnly: false,
};
const none = { students: {}, classes: {} };

describe("today's tasks", () => {
  it("asks for attendance once a class has begun, until someone is marked", () => {
    const data = {
      ...empty,
      classes: [{ id: "k", name: "Saturday", memberIds: ["ada"], status: "active" }],
      sessions: [
        session("past", -20, { kind: "class", cohortId: "k" }),
        session("done", -40, { kind: "class", cohortId: "k", marked: true }),
        session("ahead", 20, { kind: "class", cohortId: "k" }),
        session("old", -300, { kind: "class", cohortId: "k" }),
      ],
    };
    expect(tasksOf(data, NOW, none).map((t) => t.id)).toEqual(["attend past"]);
  });

  it("asks for the status owed soonest first, and never for a session nobody came to", () => {
    const data = {
      ...empty,
      sessions: [
        session("fresh", -2),
        session("late", -30),
        session("sent", -5, { noteSent: true }),
        session("empty", -6, { status: "no_show" }),
      ],
    };
    expect(tasksOf(data, NOW, none).map((t) => t.id)).toEqual(["status late", "status fresh"]);
  });

  it("offers homework only where none is open, with a reason, due at the next session", () => {
    const data = {
      ...empty,
      students: [
        student("theo", { nextAt: at(48) }),
        student("pri", { homeworkOpen: 1 }),
        student("jonah"),
      ],
    };
    expect(offersFor(data, NOW).students.map((s) => s.id)).toEqual(["theo", "jonah"]);
    const [task, ...rest] = tasksOf(data, NOW, {
      students: {
        "c-theo": { teach: [gap], habit: null, answers: 90 },
        "c-pri": { teach: [gap], habit: null, answers: 90 },
        "c-jonah": { teach: [], habit: null, answers: 0 },
      },
      classes: {},
    });
    expect(rest).toEqual([]);
    expect(task).toMatchObject({
      kind: "homework",
      who: "theo",
      dueOn: "2026-12-16",
      skills: [{ name: "Verb forms", says: "Doesn't know it yet" }],
    });
  });

  it("goes on to the next six once the first have theirs, and says how many wait behind", () => {
    const list = Array.from({ length: 14 }, (_, i) => student(`s${String(i).padStart(2, "0")}`));
    const data = { students: list, classes: [], sessions: [] };
    const first = offersFor(data, NOW);
    expect(first.students.map((s) => s.id)).toEqual(list.slice(0, 6).map((s) => s.id));
    expect(first.more).toBe(8);
    const then = offersFor(data, NOW, new Set(first.students.map((s) => s.id)));
    expect(then.students.map((s) => s.id)).toEqual(list.slice(6, 12).map((s) => s.id));
    expect(then.more).toBe(2);
  });

  it("asks once for each student whose Pro waits for a yes to a later SAT date", () => {
    const ask = {
      studentId: "theo",
      date: "2027-06-05",
      until: "2027-05-01",
      over: false,
      hours: false,
    };
    const theo = student("theo", { homeworkOpen: 1 });
    const data = { ...empty, students: [theo], proAsks: [ask, { ...ask, studentId: "gone" }] };
    expect(tasksOf(data, NOW, none)).toEqual([
      { kind: "pro", id: "pro theo 2027-06-05", student: theo, ask },
    ]);
  });

  it("puts a paused student before a warned one, both before messages, and never one off the roster", () => {
    const theo = student("theo", { homeworkOpen: 1 });
    const pri = student("pri", { homeworkOpen: 1 });
    const data = {
      ...empty,
      students: [theo, pri],
      unread: [{ studentId: "theo", count: 1, last: "Hi", at: "x" }],
      chatMarks: [
        { studentId: "pri", kind: "warned" as const, at: "a" },
        { studentId: "theo", kind: "paused" as const, at: "b", reason: "integrity" as const },
        { studentId: "gone", kind: "paused" as const, at: "c", reason: "content" as const },
      ],
    };
    expect(tasksOf(data, NOW, none).map((t) => t.id)).toEqual([
      "paused c-theo b",
      "warned c-pri a",
      "chat theo x",
    ]);
  });

  it("a parent waits a day before they are a task, the longest first, and never lapses", () => {
    const family = (parentId: string, hours: number | null) => ({
      parentId,
      parent: parentId,
      studentId: "theo",
      student: "Theo",
      last: "Hi",
      lastMine: false,
      at: at(-1),
      unread: 0,
      waitingSince: hours === null ? null : new Date(NOW - hours * 3_600_000).toISOString(),
    });
    const families = [family("new", 23), family("day", 25), family("old", 900), family("no", null)];
    const tasks = tasksOf({ ...empty, families }, NOW, none);
    expect(tasks.map((t) => t.kind === "parent" && t.family.parentId)).toEqual(["old", "day"]);
    expect(tasksOf({ ...empty, families: null }, NOW, none)).toEqual([]);
  });

  it("leaves out a message or a flag from someone no longer on the roster", () => {
    const data = {
      ...empty,
      unread: [{ studentId: "gone", count: 1, last: "Hi", at: at(-1) }],
      flags: [{ id: "f", questionId: "q", studentId: "gone", note: null, at: at(-1) }],
    };
    expect(tasksOf(data, NOW, none)).toEqual([]);
  });

  it("puts setting up first for a tutor with nothing on yet, and asks nothing on a failed read", () => {
    expect(
      tasksOf({ ...empty, setup: { calendar: false, payouts: false } }, NOW, none).map((t) => t.id)
    ).toEqual(["setup calendar", "setup payouts"]);
    expect(tasksOf({ ...empty, setup: null }, NOW, none)).toEqual([]);
  });
});

describe("the day homework is due", () => {
  it("is the next session's day, never today, and a week out without one", () => {
    expect(dueFor(at(30), NOW)).toBe("2026-12-15");
    expect(dueFor(at(3), NOW)).toBe("2026-12-21");
    expect(dueFor(at(24 * 20), NOW)).toBe("2026-12-21");
    expect(dueFor(null, NOW)).toBe("2026-12-21");
  });

  it("puts a connection that stopped working after the sessions' own work, and leaves out one only unsure", () => {
    const of = (health: "fix" | "unsure") => ({
      ...appleHealth(null),
      service: "zoom" as const,
      health,
      fix: health === "fix" ? { says: "x", label: "Connect again", href: "/x" } : null,
    });
    expect(tasksOf(empty, NOW, none, [of("fix")]).map((t) => t.id)).toEqual(["fix zoom"]);
    expect(tasksOf(empty, NOW, none, [of("unsure")])).toEqual([]);
  });
});
