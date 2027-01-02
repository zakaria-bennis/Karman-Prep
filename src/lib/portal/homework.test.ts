import { describe, expect, it, vi } from "vitest";

vi.mock("server-only", () => ({}));

import { mistakeTitle } from "@/lib/play/mistake-homework";
import { SKILLS72 } from "@/lib/skills/ids72";
import type { StudentHomeworkItem } from "@/lib/student/homework-model";
import type { CalendarData } from "@/components/student-portal/calendar/load";
import { weekSoFar } from "@/lib/study-plan/summary";
import { workshopJoin } from "@/lib/student/calendar";
import { homeworkOf, sessionsOf, waitingToday, workOf, workshopOf } from "./homework";

const item = (over: Partial<StudentHomeworkItem>): StudentHomeworkItem => ({
  key: "k",
  source: "cohort",
  title: "Transitions practice",
  size: { questions: 8 },
  dueOn: null,
  dueAt: null,
  state: "open",
  href: "/learn/set?skill=x",
  note: null,
  from: null,
  completedAt: null,
  result: null,
  ...over,
});

describe("workOf", () => {
  it("places work that has only a due time on its Central day", () => {
    // 3 am UTC on the 24th is still the 23rd in Central
    const w = workOf(item({ dueAt: "2026-11-24T03:00:00Z" }), "2026-11-22");
    expect(w?.from).toBe(1);
    expect(w?.state).toBe("todo");
  });

  it("puts open work with no date at all on today instead of dropping it", () => {
    const w = workOf(item({}), "2026-11-22");
    expect(w?.from).toBe(0);
  });

  it("still drops done work with no date at all", () => {
    expect(workOf(item({ state: "done" }), "2026-11-22")).toBeNull();
  });
});

describe("the student's own midnight", () => {
  it("keeps the teacher's due day, and puts what is done on the day it was done there", () => {
    const due = item({ dueAt: "2026-11-24T05:30:00Z" });
    expect(workOf(due, "2026-11-23", "America/New_York")?.from).toBe(0);
    const done = item({ state: "done", completedAt: "2026-11-24T07:00:00Z" });
    expect(workOf(done, "2026-11-23", "America/Los_Angeles")?.from).toBe(0);
    expect(workOf(done, "2026-11-24")?.from).toBe(0);
  });
});

describe("waitingToday: a teacher's work shows before its day", () => {
  const today = "2026-12-22";
  const school = (key: string, over: Partial<StudentHomeworkItem>) =>
    item({ key, source: "school", ...over });

  it("puts open work on today with the day it is due, missed work first, then the soonest", () => {
    const list = waitingToday(
      [
        school("later", { dueOn: "2026-12-31" }),
        school("friday", { dueOn: "2026-12-25" }),
        school("missed", { dueOn: "2026-12-19" }),
      ],
      today
    );
    expect(list.map((w) => [w.id, w.from, w.state, w.much, w.waits])).toEqual([
      ["missed", 0, "missing", "8 questions, was due Dec 19", true],
      ["friday", 0, "todo", "8 questions, due Friday", true],
      ["later", 0, "todo", "8 questions, due Dec 31", true],
    ]);
  });

  it("shows a tutor's new work the day it is set, with who set it", () => {
    const list = waitingToday(
      [
        item({ key: "t1", source: "tutor", dueOn: "2026-12-25", from: "Elena" }),
        item({ key: "t2", source: "cohort", dueAt: "2026-12-24T04:00:00Z", size: null }),
      ],
      today
    );
    expect(list.map((w) => [w.id, w.much])).toEqual([
      // 10 PM Central the day before
      ["t2", "Due tomorrow"],
      ["t1", "8 questions, due Friday, Elena"],
    ]);
  });

  it("keeps what was done today on Today, and in the week's count, though it is due later", () => {
    const early = [
      item({ key: "a", state: "done", dueOn: "2026-12-27", completedAt: `${today}T18:00:00Z` }),
      item({ key: "b", state: "done", dueOn: "2026-12-30", completedAt: "2026-12-21T18:00:00Z" }),
      item({ key: "c", dueOn: "2026-12-30" }),
    ];
    const list = waitingToday(early, today);
    expect(list.map((w) => [w.id, w.from, w.state])).toEqual([
      ["c", 0, "todo"],
      ["a", 0, "done"],
    ]);
    // both done ones count in the week they were done, once each
    const all = [...early.flatMap((i) => workOf(i, today) ?? []), ...list];
    expect(weekSoFar(all, today)).toEqual({ done: 2, given: 3, late: 0 });
  });

  it("leaves out what is due today (it is there already), done, closed, and a tutor's missed work", () => {
    expect(
      waitingToday(
        [
          school("today", { dueOn: today }),
          school("done", { dueOn: "2026-12-25", state: "done" }),
          school("closed", { dueOn: "2026-12-10" }),
          item({ key: "tutor", source: "tutor", dueOn: "2026-12-19" }),
        ],
        today
      )
    ).toEqual([]);
  });
});

describe("homeworkOf: what is booked", () => {
  it("tells a Private hour as a session with its length, and a class as a class", () => {
    const booked = [
      { kind: "private", start: "2027-01-02T16:00:00Z", end: "2027-01-02T17:00:00Z" },
      { kind: "cohort", start: "2027-01-04T00:00:00Z", end: "2027-01-04T02:00:00Z" },
    ];
    const { classes } = homeworkOf(
      { items: [], cohort: null, reviews: [], starts: null, examDone: null, failed: false },
      { booked, timeZone: "America/New_York" } as unknown as CalendarData,
      { dailyDone: false, challengeDone: false },
      3,
      Date.parse("2026-12-27T18:00:00Z")
    );
    expect(classes.map((c) => c.minutes)).toEqual([60, undefined]);
  });
});

describe("sessionsOf: an outside tutor's own sessions", () => {
  it("keeps the start, how long it is and the way in", () => {
    const [s] = sessionsOf(
      [
        {
          start: "2026-12-23T23:00:00.000Z",
          end: "2026-12-24T00:30:00.000Z",
          join: "https://zoom.us/j/1",
        },
      ],
      "2026-12-22"
    );
    expect(s).toMatchObject({ from: 1, minutes: 90, joinUrl: "https://zoom.us/j/1" });
    expect(s.at).toBe(Date.parse("2026-12-23T23:00:00.000Z"));
  });
});

describe("a mistake set the tutor gave as homework", () => {
  const set = (over: Partial<StudentHomeworkItem> = {}) =>
    workOf(
      item({ title: "Mistake set", href: "/dashboard/student", mistakes: "hw-1", ...over }),
      "2026-12-29"
    )!;

  it("opens over the page as a review, by the homework's id and never by a link", () => {
    expect(set({ size: { questions: 20 } })).toMatchObject({
      sort: "review",
      kind: "mixed",
      much: "20 questions",
      href: null,
      mistakes: { id: "hw-1" },
    });
  });

  it("says one question for one mistake, and nothing when the number is not known", () => {
    expect(set({ size: { questions: 1 } }).much).toBe("1 question");
    expect(set({ size: null }).much).toBe("");
  });

  it("on one skill is of that skill's section", () => {
    const named = (section: string) =>
      set({ title: mistakeTitle(SKILLS72.find((s) => s.section === section)) }).kind;
    expect([named("Math"), named("Reading and Writing")]).toEqual(["math", "rw"]);
  });
});

// They led to old pages of their own (gaps G27, G30 and G31, 2026-12-30)
it("a Domain quiz and a section's time trial open over the page, in their section's color", () => {
  const quiz = {
    kind: "domain",
    domainId: "algebra",
    name: "Algebra quiz",
    section: "Math",
  } as const;
  const trial = { kind: "trial", section: "Reading and Writing" } as const;
  const open = (over: Partial<StudentHomeworkItem>) =>
    workOf(item({ href: null, dueOn: "2026-12-31", ...over }), "2026-12-31");
  expect(open({ source: "school", title: "Chapter 4", opens: quiz })).toMatchObject({
    kind: "math",
    href: null,
    opens: quiz,
  });
  expect(open({ source: "trial", title: "Module 1 drill", opens: trial })).toMatchObject({
    kind: "rw",
    sort: "trial",
    opens: trial,
  });
});

describe("a cohort's week", () => {
  const at = (sat_date: string) => {
    const { weekNow, weeks } = homeworkOf(
      { items: [], cohort: { sat_date }, reviews: [], starts: null, examDone: null, failed: false },
      null,
      { dailyDone: false, challengeDone: false },
      100,
      Date.parse("2026-12-31T18:00:00Z")
    );
    return [weekNow, weeks];
  };
  it("is the ninth in the week of the SAT, and the first nine weeks before", () => {
    expect(at("2027-01-02")).toEqual([9, 9]);
    expect(at("2027-02-27")).toEqual([1, 9]);
  });
  it("has not come the week before the first class, so that class is in week 1", () => {
    expect(at("2027-03-06")).toEqual([0, 9]);
  });
  it("is counted no more once the SAT is past", () => {
    expect(at("2026-12-26")[1]).toBeNull();
  });
});

describe("a workshop", () => {
  it("keeps its Join after the page is opened again, with a saved spot", () => {
    const shown = (url: string | null) =>
      workshopOf(
        {
          id: "w1",
          title: "Transitions",
          start: "2027-01-10T23:00:00Z",
          end: "2027-01-10T23:59:00Z",
          teacher: null,
          joinUrl: workshopJoin("w1", url),
          saved: true,
        },
        [],
        null
      ).joinUrl;
    expect(shown("https://zoom.example/w")).toBe("/api/workshops/w1/join");
    expect(shown("http://zoom.example/w")).toBeNull();
    expect(shown(null)).toBeNull();
  });
});
