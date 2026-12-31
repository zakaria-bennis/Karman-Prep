import { appleHealth } from "@/lib/tutor-connections/health";
import { describe, expect, it } from "vitest";
import { dueFor, tasksOf } from "./tasks";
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
  homework: "none",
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
const empty = {
  students: [] as RosterStudent[],
  classes: [],
  sessions: [] as TutorSession[],
  flags: [],
  unread: [],
  setup: { calendar: true, payouts: true },
  readOnly: false,
};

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
    expect(tasksOf(data, NOW).map((t) => t.id)).toEqual(["attend past"]);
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
    expect(tasksOf(data, NOW).map((t) => t.id)).toEqual(["status late", "status fresh"]);
  });

  it("asks once for every student with no homework, however many, and for none who is paused or has some", () => {
    const [theo, jonah] = [student("theo"), student("jonah")];
    const data = {
      ...empty,
      students: [
        theo,
        student("pri", { homework: "has" }),
        student("ada", { homework: "off" }),
        jonah,
      ],
    };
    expect(tasksOf(data, NOW)).toEqual([
      { kind: "homework", id: "homework", students: [theo, jonah] },
    ]);
  });

  it("asks once for each student whose Pro waits for a yes to a later SAT date", () => {
    const ask = {
      studentId: "theo",
      date: "2027-06-05",
      until: "2027-05-01",
      over: false,
      hours: false,
    };
    const theo = student("theo", { homework: "has" });
    const data = { ...empty, students: [theo], proAsks: [ask, { ...ask, studentId: "gone" }] };
    expect(tasksOf(data, NOW)).toEqual([
      { kind: "pro", id: "pro theo 2027-06-05", student: theo, ask },
    ]);
  });

  it("puts a paused student before a warned one, both before messages, and never one off the roster", () => {
    const theo = student("theo", { homework: "has" });
    const pri = student("pri", { homework: "has" });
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
    expect(tasksOf(data, NOW).map((t) => t.id)).toEqual([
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
    const tasks = tasksOf({ ...empty, families }, NOW);
    expect(tasks.map((t) => t.kind === "parent" && t.family.parentId)).toEqual(["old", "day"]);
    expect(tasksOf({ ...empty, families: null }, NOW)).toEqual([]);
  });

  it("leaves out a message or a flag from someone no longer on the roster", () => {
    const data = {
      ...empty,
      unread: [{ studentId: "gone", count: 1, last: "Hi", at: at(-1) }],
      flags: [{ id: "f", questionId: "q", studentId: "gone", note: null, at: at(-1) }],
    };
    expect(tasksOf(data, NOW)).toEqual([]);
  });

  it("puts setting up first for a tutor with nothing on yet, and asks nothing on a failed read", () => {
    expect(
      tasksOf({ ...empty, setup: { calendar: false, payouts: false } }, NOW).map((t) => t.id)
    ).toEqual(["setup calendar", "setup payouts"]);
    expect(tasksOf({ ...empty, setup: null }, NOW)).toEqual([]);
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
    expect(tasksOf(empty, NOW, [of("fix")]).map((t) => t.id)).toEqual(["fix zoom"]);
    expect(tasksOf(empty, NOW, [of("unsure")])).toEqual([]);
  });
});
