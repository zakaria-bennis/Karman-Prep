import { describe, expect, it, vi } from "vitest";
import type { PortalData } from "@/lib/portal/data";
import { studentHtml, studentSubject } from "./html";
import { howLong } from "@/lib/study-plan/summary";
import { recentWin, studentEmail, type StudentEmail } from "./model";
import { runStudentEmails, type EmailStudent, type StudentEmailDeps } from "./run";
import { BATCH, isStudentTime, studentEmailOn } from "./schedule";

const TUE = "2027-01-12";
const task = (id: string, from: number, over: object = {}) => ({
  id: `${from}:${id}`,
  kind: "math",
  sort: "skill",
  name: id,
  much: "8 questions",
  state: "todo",
  from,
  href: null,
  task: { type: "set", skillId: id, id, locked: false },
  ...over,
});
/** A finished quiz that brought a skill to `to` on a day of January. */
const moved = (skillId: string, n: number, to = 4) => ({
  completed_at: `2027-01-${String(n).padStart(2, "0")}T18:00:00Z`,
  level: { skillId, from: to - 1, to },
  moves: null,
});
function portal(over: object = {}): PortalData {
  return {
    planId: "pro",
    firstName: "Maya",
    testDate: "2027-03-06",
    prefs: { studyPlan: { hours: 5, days: [1, 2, 3, 4, 5] } },
    today: { dailyDone: false, challengeDone: true, kept: true },
    streak: 0,
    skills: {},
    student: { exams: [], days: 10, now: 0, testIn: null, log: [] },
    homework: {
      work: [
        task("Slope", -1, { state: "closed" }),
        task("Slope", 0, { state: "done" }),
        task("Transitions", 0),
        task("Locked", 0, { task: { type: "set", skillId: "x", id: "x", locked: true } }),
        task("Tomorrow", 1),
      ],
      plan: { examDue: null, examForm: 99 },
    },
    ...over,
  } as unknown as PortalData;
}

describe("what the student's email says", () => {
  it("names what is left today, how long it takes, the week and the days to the SAT", () => {
    expect(studentEmail(portal(), TUE)).toEqual({
      firstName: "Maya",
      tasks: [
        { name: "Daily 10", much: "10 questions" },
        { name: "Transitions", much: "8 questions" },
      ],
      minutes: 30,
      // Slope was carried from Monday and done today: one task, not two
      week: { done: 1, given: 2, late: 0 },
      win: null,
      daysLeft: 53,
    });
  });

  it("is not sent when there is nothing to say", () => {
    expect(studentEmail(portal({ planId: "cohort" }), TUE)).toBe("plan");
    expect(studentEmail(portal({ homework: null }), TUE)).toBe("plan");
    expect(studentEmail(portal({ unread: ["progress"] }), TUE)).toBe("unread");
    expect(studentEmail(portal(), "2027-01-10")).toBe("rest-day");
    expect(studentEmail(portal({ testDate: "2027-01-13" }), TUE)).toBe("sat");
    const done = portal({ today: { dailyDone: true, challengeDone: true, kept: true } });
    done.homework!.work = [];
    expect(studentEmail(done, TUE)).toBe("nothing-left");
  });

  it("is sent on a day off that has the week's exam", () => {
    const p = portal();
    p.homework!.plan!.examDue = "2027-01-10";
    expect(studentEmail(p, "2027-01-10")).toMatchObject({
      tasks: [{ name: "Full-length exam" }, { name: "Daily 10" }, { name: "Transitions" }],
    });
  });

  it("praises only what really happened, and lately", () => {
    const skills = { "Linear functions": { level: 4 }, "Circles and radians": { level: 4 } };
    const win = (exams: object[], runs: ReturnType<typeof moved>[] = [], streak = 0) =>
      recentWin(
        { student: { exams, days: 10 }, streak, skills } as unknown as PortalData,
        runs,
        TUE
      );
    const first = { day: 1, score: 1200 };
    expect(win([first, { day: 9, score: 1260 }])).toContain("1260");
    expect(win([first, { day: 9, score: 1190 }])).toBeNull();
    expect(win([first, { day: 4, score: 1260 }])).toBeNull();
    expect(win([{ day: 9, score: 1260 }])).toBeNull();
    const lines = moved("m-linear-functions", 11);
    expect(win([], [lines])).toBe("You brought Linear functions up to Platinum.");
    expect(win([], [lines, moved("m-circles", 12)])).toContain("2 skills");
    // too long ago, on the way up, or lost again since
    expect(win([], [moved("m-linear-functions", 8)])).toBeNull();
    expect(win([], [moved("m-linear-functions", 12, 3)])).toBeNull();
    expect(win([], [moved("m-slope-and-rate-of-change", 12)])).toBeNull();
    expect(win([], [], 5)).toContain("5 day streak");
  });

  it("reads well, and keeps a name from breaking the page", () => {
    expect([5, 60, 145].map(howLong)).toEqual(["5 minutes", "1 hour", "2 hours 25 minutes"]);
    const email = { ...(studentEmail(portal(), TUE) as StudentEmail), firstName: "<b>" };
    const html = studentHtml(email, {
      today: "https://x.test/t",
      stop: "https://x.test/s?a=1&b=2",
    });
    expect(studentSubject(email)).toBe("2 things for today, about 30 minutes");
    expect(html).toContain("&lt;b&gt;, about 30 minutes today");
    expect(html).toContain("s?a=1&amp;b=2");
    expect(html).toContain("1 of 2 tasks done this week.");
  });
});

describe("when it goes out", () => {
  const fourInLA = new Date("2027-01-13T00:10:00Z");
  it("goes at 4 pm where the student is, and Central when nobody knows", () => {
    expect(isStudentTime(fourInLA, "America/Los_Angeles")).toBe(true);
    expect(isStudentTime(new Date("2027-01-12T23:58:00Z"), "America/Los_Angeles")).toBe(false);
    expect(isStudentTime(fourInLA, "America/New_York")).toBe(false);
    expect(isStudentTime(new Date("2027-01-12T22:00:00Z"), null)).toBe(true);
  });

  const student = (n: number): EmailStudent => ({
    userId: `u${n}`,
    clerkId: `c${n}`,
    email: `${n}@example.invalid`,
    timeZone: "America/Los_Angeles",
  });
  const ready = studentEmail(portal(), TUE);
  const deps = (over: Partial<StudentEmailDeps> = {}) => ({
    waiting: vi.fn(async () => [student(1)]),
    claim: vi.fn(async () => true),
    read: vi.fn(async () => ready),
    send: vi.fn(async () => {}),
    mark: vi.fn(async () => {}),
    log: vi.fn(),
    ...over,
  });
  const on = { STUDENT_DAILY_EMAIL: "on" };

  it("reads nothing at all until it is switched on", async () => {
    expect(["true", "ON", ""].some((v) => studentEmailOn({ STUDENT_DAILY_EMAIL: v }))).toBe(false);
    const d = deps();
    await runStudentEmails(d, fourInLA, {});
    expect(d.waiting).not.toHaveBeenCalled();
  });

  it("sends once, skips an empty day, and carries on past a failure", async () => {
    const d = deps();
    expect(await runStudentEmails(d, fourInLA, on)).toMatchObject({ sent: 1 });
    expect(d.mark).toHaveBeenCalledWith(student(1), fourInLA, "sent");

    const taken = deps({ claim: vi.fn(async () => false) });
    await runStudentEmails(taken, fourInLA, on);
    expect(taken.send).not.toHaveBeenCalled();

    const rest = deps({ read: vi.fn(async () => "rest-day" as const) });
    expect(await runStudentEmails(rest, fourInLA, on)).toMatchObject({ sent: 0, skipped: 1 });

    const send = vi.fn(async () => {}).mockRejectedValueOnce(new Error("down"));
    const two = deps({ waiting: vi.fn(async () => [student(1), student(2)]), send });
    expect(await runStudentEmails(two, fourInLA, on)).toMatchObject({ sent: 1, failed: 1 });
  });

  it("takes a few at a time, and only with an address", async () => {
    const many = [
      { ...student(0), email: null },
      ...Array.from({ length: 100 }, (_, i) => student(i + 1)),
    ];
    const d = deps({ waiting: vi.fn(async () => many) });
    expect(await runStudentEmails(d, fourInLA, on)).toMatchObject({ sent: BATCH });
  });

  it("gets through four thousand students of one time zone before its two hours are over", async () => {
    vi.useFakeTimers({ now: fourInLA });
    const read = vi.fn(async () => {
      await new Promise((go) => setTimeout(go, 1_000)); // a whole portal, on a slow day
      return ready;
    });
    const d = deps({
      waiting: vi.fn(async () => Array.from({ length: 100 }, (_, i) => student(i))),
      read,
    });
    const run = runStudentEmails(d, fourInLA, on);
    await vi.advanceTimersByTimeAsync(20_000);
    const { sent } = await run;
    vi.useRealTimers();
    const runs = 120 / 2;
    expect(sent * runs).toBeGreaterThanOrEqual(4_000);
  });
});
